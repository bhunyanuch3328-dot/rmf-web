from datetime import datetime, timezone
from typing import Annotated, Optional

from fastapi import Body, Depends, Path

from api_server import models as mdl
from api_server.fast_io import FastIORouter
from api_server.logging import LoggerAdapter, get_logger
from api_server.repositories import TaskRepository
from api_server.response import RawJSONResponse
from api_server.rmf_io import RmfService, get_tasks_service
from api_server.routes.tasks.tasks import is_task_dispatch_response_success

router = FastIORouter(tags=["Task"])


def _now_millis() -> int:
    return int(datetime.now(timezone.utc).timestamp() * 1000)


def _to_dispatch_task_request(
    simple_request: mdl.SimpleDispatchTaskRequest,
) -> mdl.DispatchTaskRequest:
    description = simple_request.description
    now = _now_millis()
    return mdl.DispatchTaskRequest(
        type="dispatch_task_request",
        request=mdl.TaskRequest(
            unix_millis_request_time=now,
            unix_millis_earliest_start_time=now,
            requester="external_api",
            category="compose",
            labels=[f"client_task_id={simple_request.task_id}"],
            description=mdl.make_perform_action_description(
                simple_request.category,
                description.id,
                description.load_type,
                description.pickup_location,
                description.dropoff_location,
            ),
        ),
    )


async def _find_latest_state_by_task_id(
    task_repo: TaskRepository, task_id: str
) -> Optional[mdl.TaskState]:
    states = await task_repo.query_task_states(
        label=mdl.Labels.from_strings([f"client_task_id={task_id}"])
    )
    if not states:
        return None
    # A task_id should map to exactly one RMF task, but if the caller ever
    # dispatches with a reused id, fall back to the most recently created one
    # rather than an arbitrary one.
    return max(states, key=lambda s: s.booking.unix_millis_request_time or 0)


def _task_not_found_response(task_id: str) -> RawJSONResponse:
    simple_resp = mdl.SimpleDispatchTaskResponse(
        success=False, error_msg=f"task '{task_id}' not found"
    )
    return RawJSONResponse(simple_resp.model_dump_json(), 404)


@router.post(
    "/dispatch_task",
    response_model=mdl.SimpleDispatchTaskResponse,
    responses={400: {"model": mdl.SimpleDispatchTaskResponse}},
)
async def post_dispatch_task(
    simple_request: Annotated[mdl.SimpleDispatchTaskRequest, Body(...)],
    task_repo: Annotated[TaskRepository, Depends(TaskRepository)],
    logger: Annotated[LoggerAdapter, Depends(get_logger)],
    tasks_service: Annotated[RmfService, Depends(get_tasks_service)],
):
    dispatch_request = _to_dispatch_task_request(simple_request)
    logger.debug("dispatching task to rmf %s", dispatch_request)
    resp = mdl.TaskDispatchResponse.model_validate_json(
        await tasks_service.call(dispatch_request.model_dump_json(exclude_none=True))
    )
    logger.debug("rmf response %s", resp)

    if not is_task_dispatch_response_success(resp.root):
        error_msg = "unknown error"
        if resp.root.errors:
            error_msg = (
                resp.root.errors[0].detail or resp.root.errors[0].category or error_msg
            )
        simple_resp = mdl.SimpleDispatchTaskResponse(
            success=False,
            error_msg=error_msg,
            detail=[
                mdl.SimpleDispatchTaskDetail(
                    task_id=simple_request.task_id,
                    status="reject",
                )
            ],
        )
        return RawJSONResponse(simple_resp.model_dump_json(), 400)

    await task_repo.save_task_state(resp.root.state)
    await task_repo.save_task_request(resp.root.state, dispatch_request.request)

    return mdl.SimpleDispatchTaskResponse(
        success=True,
        error_msg="none",
        detail=[
            mdl.SimpleDispatchTaskDetail(
                task_id=simple_request.task_id,
                status="booking",
                assigned=mdl.map_simple_assigned(resp.root.state),
            )
        ],
    )


@router.get(
    "/{task_id}/status",
    response_model=mdl.SimpleDispatchTaskResponse,
    responses={404: {"model": mdl.SimpleDispatchTaskResponse}},
)
async def get_task_status(
    task_repo: Annotated[TaskRepository, Depends(TaskRepository)],
    task_id: Annotated[
        str,
        Path(
            ...,
            description="The caller-provided task_id, as sent in the original "
            "dispatch_task request body. RMF's own internal task id is never "
            "used or exposed by this endpoint.",
        ),
    ],
):
    state = await _find_latest_state_by_task_id(task_repo, task_id)
    if state is None:
        return _task_not_found_response(task_id)

    return mdl.SimpleDispatchTaskResponse(
        success=True,
        error_msg="none",
        detail=[mdl.to_simple_detail(state)],
    )


@router.get("/alltaskstatus", response_model=mdl.SimpleDispatchTaskResponse)
async def get_all_task_status(
    task_repo: Annotated[TaskRepository, Depends(TaskRepository)],
):
    states = await task_repo.query_task_states()
    return mdl.SimpleDispatchTaskResponse(
        success=True,
        error_msg="none",
        detail=[mdl.to_simple_detail(state) for state in states],
    )


@router.post(
    "/hold_task",
    response_model=mdl.TaskInterruptionResponse,
    responses={404: {"model": mdl.SimpleDispatchTaskResponse}},
)
async def post_hold_task(
    simple_request: Annotated[mdl.SimpleTaskIdRequest, Body(...)],
    task_repo: Annotated[TaskRepository, Depends(TaskRepository)],
    tasks_service: Annotated[RmfService, Depends(get_tasks_service)],
):
    state = await _find_latest_state_by_task_id(task_repo, simple_request.task_id)
    if state is None:
        return _task_not_found_response(simple_request.task_id)

    request = mdl.TaskInterruptionRequest(
        type="interrupt_task_request",
        task_id=state.booking.id,
        labels=simple_request.labels,
    )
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


@router.post(
    "/cancel_task",
    response_model=mdl.TaskCancelResponse,
    responses={404: {"model": mdl.SimpleDispatchTaskResponse}},
)
async def post_cancel_task(
    simple_request: Annotated[mdl.SimpleTaskIdRequest, Body(...)],
    task_repo: Annotated[TaskRepository, Depends(TaskRepository)],
    tasks_service: Annotated[RmfService, Depends(get_tasks_service)],
):
    state = await _find_latest_state_by_task_id(task_repo, simple_request.task_id)
    if state is None:
        return _task_not_found_response(simple_request.task_id)

    request = mdl.CancelTaskRequest(
        type="cancel_task_request",
        task_id=state.booking.id,
        labels=simple_request.labels,
    )
    return RawJSONResponse(
        await tasks_service.call(request.model_dump_json(exclude_none=True))
    )
