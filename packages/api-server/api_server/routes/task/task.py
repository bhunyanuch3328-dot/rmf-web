import asyncio
import json
import logging
import time
from typing import Annotated, Any, Dict, Optional

from fastapi import Body, Depends
from pydantic import BaseModel

from api_server import models as mdl
from api_server.fast_io import FastIORouter
from api_server.repositories import TaskRepository
from api_server.response import RawJSONResponse
from api_server.rmf_io import RmfService, get_tasks_service
from api_server.routes.tasks.tasks import is_task_dispatch_response_success

router = FastIORouter(tags=["Task"])

logger = logging.getLogger(__name__)

GO_TO_PLACE_CATEGORY = "go_to_place"
GO_TO_STANDBY_CATEGORY = "go_to_standby"
STANDBY_TIMEOUT_SECS = 300  # 5 minutes

# task_id -> {load_type, standby_location, fleet_name, robot_name, rmf_task_id}
_reservations: Dict[str, dict] = {}


class ActionTaskDescription(BaseModel):
    load_type: str
    pickup_location: str
    dropoff_location: str
    id: Optional[str] = "load_001"


class StandbyTaskDescription(BaseModel):
    load_type: str
    location: str


class DispatchTaskRequest(BaseModel):
    task_id: Optional[str] = None
    category: str
    description: Dict[str, Any]
    requester: Optional[str] = None
    fleet_name: Optional[str] = None
    robot: Optional[str] = None


async def _expire_reservation(task_id: str, rmf_task_id: str):
    await asyncio.sleep(STANDBY_TIMEOUT_SECS)
    if task_id not in _reservations:
        return  # already consumed by dispatch_task

    _reservations.pop(task_id, None)
    logger.warning(
        f"Standby reservation '{task_id}' expired after {STANDBY_TIMEOUT_SECS}s — "
        f"cancelling RMF task '{rmf_task_id}'"
    )

    cancel = mdl.CancelTaskRequest(
        type="cancel_task_request",
        task_id=rmf_task_id,
        labels=["standby_timeout"],
    )
    try:
        await get_tasks_service().call(cancel.model_dump_json(exclude_none=True))
    except Exception as e:
        logger.error(f"Failed to cancel expired standby task '{rmf_task_id}': {e}")


def _base_task_request(now_ms: int) -> dict:
    return {
        "unix_millis_request_time": now_ms,
        "unix_millis_earliest_start_time": now_ms,
    }


def _go_to_place_description(waypoint: str) -> dict:
    return {
        "category": "go_to_place",
        "phases": [
            {
                "activity": {
                    "category": "go_to_place",
                    "description": {"one_of": [{"waypoint": waypoint}]},
                }
            }
        ],
    }


def _build_rmf_payload(
    request: DispatchTaskRequest, reservation: Optional[dict] = None
) -> dict:
    category = request.category
    now_ms = int(time.time() * 1000)

    if category == GO_TO_STANDBY_CATEGORY:
        desc = StandbyTaskDescription(**request.description)
        task_request: dict = {
            **_base_task_request(now_ms),
            "category": "compose",
            "description": _go_to_place_description(desc.location),
            "labels": [
                f"task_id={request.task_id}",
                f"load_type={desc.load_type}",
            ],
        }
        if request.requester:
            task_request["requester"] = request.requester
        if request.fleet_name:
            task_request["fleet_name"] = request.fleet_name
        if request.robot and request.fleet_name:
            return {
                "type": "robot_task_request",
                "robot": request.robot,
                "fleet": request.fleet_name,
                "request": task_request,
            }
        return {"type": "dispatch_task_request", "request": task_request}

    if category == GO_TO_PLACE_CATEGORY:
        one_of = request.description.get("one_of", [])
        waypoint = (
            request.description.get("place")
            or request.description.get("waypoint")
            or (one_of[0].get("waypoint", "") if one_of else "")
        )
        task_description = _go_to_place_description(waypoint)
    else:
        desc = ActionTaskDescription(**request.description)
        action_description = {
            "id": desc.id,
            "load_type": desc.load_type,
            "pickup_location": desc.pickup_location,
            "dropoff_location": desc.dropoff_location,
        }
        expected_finish_location = (
            desc.pickup_location
            if category == "perform_pickup"
            else desc.dropoff_location
        )
        perform_action = {
            "category": "perform_action",
            "description": {
                "unix_millis_action_duration_estimate": 60000,
                "category": category,
                "expected_finish_location": expected_finish_location,
                "description": action_description,
                "use_tool_sink": False,
            },
        }
        task_description = {
            "category": category,
            "description": action_description,
            "phases": [
                {
                    "activity": {
                        "category": "sequence",
                        "description": {"activities": [perform_action]},
                    }
                }
            ],
        }

    task_request = {
        **_base_task_request(now_ms),
        "category": "compose",
        "description": task_description,
    }

    if request.requester:
        task_request["requester"] = request.requester
    if request.task_id:
        task_request["labels"] = [f"task_id={request.task_id}"]

    if reservation and reservation.get("robot_name") and reservation.get("fleet_name"):
        return {
            "type": "robot_task_request",
            "robot": reservation["robot_name"],
            "fleet": reservation["fleet_name"],
            "request": task_request,
        }

    # Force a specific robot when both robot and fleet_name are given.
    # robot_task_request queues behind the robot's current task (does not
    # cancel it), while ensuring the correct robot executes this task.
    if request.robot and request.fleet_name:
        return {
            "type": "robot_task_request",
            "robot": request.robot,
            "fleet": request.fleet_name,
            "request": task_request,
        }

    fleet_name = (reservation or {}).get("fleet_name") or request.fleet_name
    if fleet_name:
        task_request["fleet_name"] = fleet_name

    return {"type": "dispatch_task_request", "request": task_request}


@router.post(
    "/dispatch_task",
    response_model=mdl.TaskDispatchResponse,
    responses={400: {"model": mdl.TaskDispatchResponse}},
)
async def post_dispatch_task(
    request: Annotated[DispatchTaskRequest, Body(...)],
    task_repo: Annotated[TaskRepository, Depends(TaskRepository)],
    tasks_service: Annotated[RmfService, Depends(get_tasks_service)],
):
    reservation = None

    if request.category == GO_TO_STANDBY_CATEGORY:
        # Standby: dispatch go_to_place then store reservation
        payload = _build_rmf_payload(request)
        resp = mdl.TaskDispatchResponse.model_validate_json(
            await tasks_service.call(json.dumps(payload))
        )
        if not is_task_dispatch_response_success(resp.root):
            return RawJSONResponse(resp.model_dump_json(), 400)

        await task_repo.save_task_state(resp.root.state)
        rmf_request = mdl.DispatchTaskRequest.model_validate(payload)
        await task_repo.save_task_request(resp.root.state, rmf_request.request)

        rmf_task_id = resp.root.state.booking.id
        assigned = resp.root.state.assigned_to
        desc = StandbyTaskDescription(**request.description)
        _reservations[request.task_id] = {
            "load_type": desc.load_type,
            "standby_location": desc.location,
            "fleet_name": assigned.group if assigned else request.fleet_name,
            "robot_name": assigned.name if assigned else request.robot,
            "rmf_task_id": rmf_task_id,
        }
        asyncio.create_task(_expire_reservation(request.task_id, rmf_task_id))
        logger.info(
            f"Standby reservation '{request.task_id}' created for RMF task '{rmf_task_id}' "
            f"— expires in {STANDBY_TIMEOUT_SECS}s"
        )
        return resp

    # Non-standby: check for existing reservation by task_id
    if request.task_id:
        reservation = _reservations.pop(request.task_id, None)
        if reservation and not reservation.get("robot_name"):
            rmf_task_id = reservation.get("rmf_task_id")
            if rmf_task_id:
                state = await task_repo.get_task_state(rmf_task_id)
                if state and state.assigned_to:
                    reservation["robot_name"] = state.assigned_to.name
                    reservation["fleet_name"] = state.assigned_to.group
                    logger.info(
                        f"Resolved robot for reservation '{request.task_id}': "
                        f"{state.assigned_to.group}/{state.assigned_to.name}"
                    )
                else:
                    logger.warning(
                        f"Reservation '{request.task_id}' has no assigned robot yet — "
                        f"dispatching to fleet '{reservation.get('fleet_name')}' without robot lock"
                    )

    payload = _build_rmf_payload(request, reservation)
    resp = mdl.TaskDispatchResponse.model_validate_json(
        await tasks_service.call(json.dumps(payload))
    )
    if not is_task_dispatch_response_success(resp.root):
        return RawJSONResponse(resp.model_dump_json(), 400)
    await task_repo.save_task_state(resp.root.state)
    rmf_request = mdl.DispatchTaskRequest.model_validate(payload)
    await task_repo.save_task_request(resp.root.state, rmf_request.request)
    return resp


@router.post("/hold_task", response_model=mdl.TaskInterruptionResponse)
async def post_hold_task(
    request: Annotated[mdl.TaskInterruptionRequest, Body(...)],
    tasks_service: Annotated[RmfService, Depends(get_tasks_service)],
):
    return RawJSONResponse(
        await tasks_service.call(request.model_dump_json(exclude_none=True))
    )


@router.post("/resume_task", response_model=mdl.TaskResumeResponse)
async def post_resume_task(
    request: Annotated[mdl.TaskResumeRequest, Body(...)],
    tasks_service: Annotated[RmfService, Depends(get_tasks_service)],
):
    return RawJSONResponse(
        await tasks_service.call(request.model_dump_json(exclude_none=True))
    )


@router.post("/cancel_task", response_model=mdl.TaskCancelResponse)
async def post_cancel_task(
    request: Annotated[mdl.CancelTaskRequest, Body(...)],
    tasks_service: Annotated[RmfService, Depends(get_tasks_service)],
):
    return RawJSONResponse(
        await tasks_service.call(request.model_dump_json(exclude_none=True))
    )
