import json
from unittest.mock import patch
from uuid import uuid4

from api_server.rmf_io import get_tasks_service
from api_server.test import AppFixture

from .task import DispatchTaskRequest, TaskDescription, _build_rmf_payload


# ---------------------------------------------------------------------------
# Level 1: Unit tests — pure logic, no network, no RMF
# ---------------------------------------------------------------------------
class TestBuildRmfPayload(AppFixture):
    """Verify _build_rmf_payload builds the correct RMF compose structure."""

    def _make_request(
        self, category="perform_delivery", task_id=None, fleet_name=None, requester=None
    ):
        return DispatchTaskRequest(
            task_id=task_id,
            category=category,
            description=TaskDescription(
                load_type="eurobin",
                pickup_location="node_3",
                dropoff_location="node_4",
                id="bin_001",
            ),
            requester=requester,
            fleet_name=fleet_name,
        )

    def test_outer_type_is_dispatch_task_request(self):
        payload = _build_rmf_payload(self._make_request())
        self.assertEqual("dispatch_task_request", payload["type"])

    def test_inner_category_is_compose(self):
        payload = _build_rmf_payload(self._make_request())
        self.assertEqual("compose", payload["request"]["category"])

    def test_description_category_matches_input(self):
        payload = _build_rmf_payload(self._make_request(category="perform_delivery"))
        self.assertEqual(
            "perform_delivery", payload["request"]["description"]["category"]
        )

    def test_action_description_fields(self):
        payload = _build_rmf_payload(self._make_request())
        action_desc = payload["request"]["description"]["phases"][0]["activity"][
            "description"
        ]["activities"][0]["description"]["description"]
        self.assertEqual("eurobin", action_desc["load_type"])
        self.assertEqual("node_3", action_desc["pickup_location"])
        self.assertEqual("node_4", action_desc["dropoff_location"])
        self.assertEqual("bin_001", action_desc["id"])

    def test_expected_finish_location_delivery_is_dropoff(self):
        """perform_delivery and perform_dropoff should finish at dropoff."""
        for category in ("perform_delivery", "perform_dropoff"):
            payload = _build_rmf_payload(self._make_request(category=category))
            finish = payload["request"]["description"]["phases"][0]["activity"][
                "description"
            ]["activities"][0]["description"]["expected_finish_location"]
            self.assertEqual("node_4", finish, f"failed for category={category}")

    def test_expected_finish_location_pickup_is_pickup(self):
        """perform_pickup should finish at pickup, not dropoff."""
        payload = _build_rmf_payload(self._make_request(category="perform_pickup"))
        finish = payload["request"]["description"]["phases"][0]["activity"][
            "description"
        ]["activities"][0]["description"]["expected_finish_location"]
        self.assertEqual("node_3", finish)

    def test_task_id_injected_as_label(self):
        payload = _build_rmf_payload(self._make_request(task_id="MY_ORDER_001"))
        self.assertIn("labels", payload["request"])
        self.assertIn("task_id=MY_ORDER_001", payload["request"]["labels"])

    def test_no_task_id_means_no_labels(self):
        payload = _build_rmf_payload(self._make_request(task_id=None))
        self.assertNotIn("labels", payload["request"])

    def test_fleet_name_included_when_provided(self):
        payload = _build_rmf_payload(self._make_request(fleet_name="kconbot_fleet"))
        self.assertEqual("kconbot_fleet", payload["request"]["fleet_name"])

    def test_fleet_name_absent_when_not_provided(self):
        payload = _build_rmf_payload(self._make_request(fleet_name=None))
        self.assertNotIn("fleet_name", payload["request"])

    def test_requester_included_when_provided(self):
        payload = _build_rmf_payload(self._make_request(requester="my_app"))
        self.assertEqual("my_app", payload["request"]["requester"])

    def test_timestamps_are_set(self):
        payload = _build_rmf_payload(self._make_request())
        self.assertIn("unix_millis_request_time", payload["request"])
        self.assertIn("unix_millis_earliest_start_time", payload["request"])
        self.assertGreater(payload["request"]["unix_millis_request_time"], 0)


# ---------------------------------------------------------------------------
# Level 2: Integration tests — HTTP layer with mocked tasks_service
# ---------------------------------------------------------------------------
MOCK_TASK_ID = str(uuid4())
MOCK_SUCCESS_RESPONSE = json.dumps(
    {
        "success": True,
        "state": {"booking": {"id": MOCK_TASK_ID}},
    }
)

BASE_BODY = {
    "category": "perform_delivery",
    "description": {
        "load_type": "eurobin",
        "pickup_location": "node_3",
        "dropoff_location": "node_4",
    },
}


class TestDispatchTaskEndpoint(AppFixture):
    def test_dispatch_success(self):
        with patch.object(get_tasks_service(), "call") as mock:
            mock.return_value = MOCK_SUCCESS_RESPONSE
            resp = self.client.post("/task/dispatch_task", json=BASE_BODY)
        self.assertEqual(200, resp.status_code, resp.content)

    def test_dispatch_task_saved_to_db(self):
        """After dispatch, the task state must be queryable."""
        task_id = str(uuid4())
        with patch.object(get_tasks_service(), "call") as mock:
            mock.return_value = json.dumps(
                {
                    "success": True,
                    "state": {"booking": {"id": task_id}},
                }
            )
            self.client.post("/task/dispatch_task", json=BASE_BODY)

        resp = self.client.get(f"/tasks/{task_id}/state")
        self.assertEqual(200, resp.status_code, resp.content)
        self.assertEqual(task_id, resp.json()["booking"]["id"])

    def test_dispatch_with_task_id_label(self):
        """User-provided task_id must appear as a label in the RMF payload."""
        with patch.object(get_tasks_service(), "call") as mock:
            mock.return_value = MOCK_SUCCESS_RESPONSE
            resp = self.client.post(
                "/task/dispatch_task",
                json={**BASE_BODY, "task_id": "MY_ORDER_001"},
            )
            self.assertEqual(200, resp.status_code, resp.content)
            called_payload = json.loads(mock.call_args[0][0])
            self.assertIn("task_id=MY_ORDER_001", called_payload["request"]["labels"])

    def test_dispatch_without_task_id_no_labels(self):
        """No task_id in request means no labels in RMF payload."""
        with patch.object(get_tasks_service(), "call") as mock:
            mock.return_value = MOCK_SUCCESS_RESPONSE
            self.client.post("/task/dispatch_task", json=BASE_BODY)
            called_payload = json.loads(mock.call_args[0][0])
            self.assertNotIn("labels", called_payload["request"])

    def test_dispatch_rmf_failure_returns_400(self):
        with patch.object(get_tasks_service(), "call") as mock:
            mock.return_value = (
                '{"success": false, "errors": [{"code": 1, "detail": "no robot"}]}'
            )
            resp = self.client.post("/task/dispatch_task", json=BASE_BODY)
        self.assertEqual(400, resp.status_code, resp.content)

    def test_hold_task(self):
        with patch.object(get_tasks_service(), "call") as mock:
            mock.return_value = '{"success": true, "token": "tok"}'
            resp = self.client.post(
                "/task/hold_task",
                json={"type": "interrupt_task_request", "task_id": MOCK_TASK_ID},
            )
        self.assertEqual(200, resp.status_code, resp.content)

    def test_resume_task(self):
        with patch.object(get_tasks_service(), "call") as mock:
            mock.return_value = '{"success": true}'
            resp = self.client.post(
                "/task/resume_task",
                json={"for_task": MOCK_TASK_ID},
            )
        self.assertEqual(200, resp.status_code, resp.content)

    def test_cancel_task(self):
        with patch.object(get_tasks_service(), "call") as mock:
            mock.return_value = '{"success": true}'
            resp = self.client.post(
                "/task/cancel_task",
                json={"type": "cancel_task_request", "task_id": MOCK_TASK_ID},
            )
        self.assertEqual(200, resp.status_code, resp.content)
