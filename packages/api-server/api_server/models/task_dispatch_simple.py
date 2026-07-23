from typing import Any, Dict, List

from pydantic import BaseModel, Field
from typing_extensions import Literal

from .rmf_api import task_state as _task_state


class SimpleDeliveryDescription(BaseModel):
    load_type: str
    pickup_location: str
    dropoff_location: str
    id: str


class SimpleDispatchTaskRequest(BaseModel):
    type: Literal["dispatch_task_request"] = "dispatch_task_request"
    task_id: str = Field(
        ...,
        description="Caller-provided reference id, kept as a label on the RMF task so it can be traced back",
    )
    category: str = Field(
        ...,
        description="perform_delivery, perform_pickup or perform_dropoff",
    )
    description: SimpleDeliveryDescription


class SimpleAssignedInfo(BaseModel):
    fleet_name: str = "-"
    robot_name: str = "-"


class SimpleDispatchTaskDetail(BaseModel):
    task_id: str
    status: str
    assigned: SimpleAssignedInfo = Field(default_factory=SimpleAssignedInfo)


class SimpleDispatchTaskResponse(BaseModel):
    success: bool
    error_msg: str
    detail: List[SimpleDispatchTaskDetail] = Field(default_factory=list)


# Simplified status vocabulary exposed to external callers, mapped from RMF's
# real TaskState.status / TaskState.dispatch.status:
#   booking  - task created, dispatch bidding not started yet (or state uninitialized)
#   queue    - RMF dispatcher is bidding out the task to fleets
#   pending  - a fleet/robot has been picked (or the task is sitting in that
#              robot's own queue), but it hasn't started the task yet
#   active   - the robot is actively working on the task right now
#   complete - task finished (including a phase that was legitimately skipped)
#   cancel   - task was cancelled or killed, at any stage
#   fail     - task or event errored out
def map_simple_status(state: _task_state.TaskState) -> str:
    if state.killed is not None:
        return "cancel"
    if state.status in (_task_state.Status.canceled, _task_state.Status.killed):
        return "cancel"

    if state.status is None:
        dispatch = state.dispatch
        if dispatch is None:
            return "booking"
        if dispatch.status == _task_state.Status2.failed_to_assign:
            return "reject"
        if dispatch.status == _task_state.Status2.canceled_in_flight:
            return "cancel"
        if dispatch.status == _task_state.Status2.queued:
            return "queue"
        return "pending"  # selected / dispatched, waiting to start

    if state.status == _task_state.Status.completed:
        return "complete"
    if state.status in (_task_state.Status.failed, _task_state.Status.error):
        return "fail"
    if state.status in (
        _task_state.Status.underway,
        _task_state.Status.standby,
        _task_state.Status.delayed,
        _task_state.Status.blocked,
    ):
        return "active"
    if state.status == _task_state.Status.uninitialized:
        return "booking"
    if state.status == _task_state.Status.skipped:
        return "complete"
    # queued
    return "pending"


def map_simple_assigned(state: _task_state.TaskState) -> SimpleAssignedInfo:
    if state.assigned_to is not None:
        return SimpleAssignedInfo(
            fleet_name=state.assigned_to.group, robot_name=state.assigned_to.name
        )
    if state.dispatch is not None and state.dispatch.assignment is not None:
        assignment = state.dispatch.assignment
        return SimpleAssignedInfo(
            fleet_name=assignment.fleet_name or "-",
            robot_name=assignment.expected_robot_name or "-",
        )
    return SimpleAssignedInfo()


def to_simple_detail(state: _task_state.TaskState) -> SimpleDispatchTaskDetail:
    return SimpleDispatchTaskDetail(
        task_id=state.booking.id,
        status=map_simple_status(state),
        assigned=map_simple_assigned(state),
    )


def make_perform_action_description(
    category: str,
    delivery_id: str,
    load_type: str,
    pickup: str,
    dropoff: str,
) -> Dict[str, Any]:
    """
    Mirrors project_rmf's dispatch_perform_common.make_perform_description(),
    building a compose/sequence/perform_action task description.
    """
    action_description = {
        "id": delivery_id,
        "load_type": load_type,
        "pickup_location": pickup,
        "dropoff_location": dropoff,
    }

    expected_finish_location = dropoff
    if category == "perform_pickup":
        expected_finish_location = pickup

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

    return {
        "category": category,
        "description": action_description,
        "phases": [
            {
                "activity": {
                    "category": "sequence",
                    "description": {"activities": [perform_action]},
                },
            },
        ],
    }
