import { Button, ButtonProps, Tooltip, Typography } from '@mui/material';
import { TaskStateOutput as TaskState } from 'api-client';
import React from 'react';

import { useAppController, useRmfApi, useUserProfile } from '../../hooks';
import { Enforcer } from '../../services';
import { AppEvents } from '../app-events';
import { ConfirmationDialog } from '../confirmation-dialog';

export interface TaskInterruptionButtonProp extends ButtonProps {
  taskId: string | null;
  buttonText?: string;
}

const TerminalStatuses = ['canceled', 'killed', 'completed', 'failed'];

function isTaskInterrupted(state: TaskState | null): boolean {
  if (!state || !state.interruptions) {
    return false;
  }
  return Object.values(state.interruptions).some((interruption) => !interruption.resumed_by);
}

function useTaskState(taskId: string | null): TaskState | null {
  const rmfApi = useRmfApi();
  const [taskState, setTaskState] = React.useState<TaskState | null>(null);

  React.useEffect(() => {
    if (!taskId) {
      return;
    }
    const sub = rmfApi.getTaskStateObs(taskId).subscribe((state) => {
      setTaskState(state);
    });
    return () => sub.unsubscribe();
  }, [rmfApi, taskId]);

  return taskState;
}

export function TaskPauseButton({
  taskId,
  buttonText,
  ...otherProps
}: TaskInterruptionButtonProp): JSX.Element {
  const rmfApi = useRmfApi();
  const appController = useAppController();
  const profile = useUserProfile();
  const taskState = useTaskState(taskId);
  const [openConfirmDialog, setOpenConfirmDialog] = React.useState(false);

  const userCanPauseTask = profile && Enforcer.canCancelTask(profile);
  const isPausable =
    taskState &&
    taskState.status &&
    !TerminalStatuses.includes(taskState.status) &&
    !isTaskInterrupted(taskState);

  const handlePauseTaskClick = React.useCallback<React.MouseEventHandler>(async () => {
    if (!taskState) {
      return;
    }
    try {
      await rmfApi.tasksApi?.postInterruptTaskTasksInterruptTaskPost({
        type: 'interrupt_task_request',
        task_id: taskState.booking.id,
        labels: profile ? [profile.user.username] : undefined,
      });
      appController.showAlert('success', 'Task pause requested');
      AppEvents.refreshTaskApp.next();
    } catch (e) {
      appController.showAlert('error', `Failed to pause task: ${(e as Error).message}`);
    }
    setOpenConfirmDialog(false);
  }, [appController, taskState, rmfApi, profile]);

  return (
    <>
      {isPausable && userCanPauseTask ? (
        <Button onClick={() => setOpenConfirmDialog(true)} {...otherProps}>
          {buttonText ?? 'Pause Task'}
        </Button>
      ) : (
        <Tooltip
          title={
            !userCanPauseTask
              ? "You don't have permission to pause tasks."
              : 'Task cannot be paused.'
          }
        >
          <Button disabled sx={{ '&.Mui-disabled': { pointerEvents: 'auto' } }} {...otherProps}>
            {buttonText ?? 'Pause Task'}
          </Button>
        </Tooltip>
      )}
      {openConfirmDialog && (
        <ConfirmationDialog
          confirmText="Confirm"
          cancelText="Cancel"
          open={openConfirmDialog}
          title={`Pause task [${taskState?.booking.id || 'n/a'}]`}
          submitting={undefined}
          onClose={() => setOpenConfirmDialog(false)}
          onSubmit={handlePauseTaskClick}
        >
          <Typography>Are you sure you would like to pause this task?</Typography>
        </ConfirmationDialog>
      )}
    </>
  );
}

export function TaskResumeButton({
  taskId,
  buttonText,
  ...otherProps
}: TaskInterruptionButtonProp): JSX.Element {
  const rmfApi = useRmfApi();
  const appController = useAppController();
  const profile = useUserProfile();
  const taskState = useTaskState(taskId);
  const [openConfirmDialog, setOpenConfirmDialog] = React.useState(false);

  const userCanResumeTask = profile && Enforcer.canCancelTask(profile);
  const isResumable = isTaskInterrupted(taskState);

  const handleResumeTaskClick = React.useCallback<React.MouseEventHandler>(async () => {
    if (!taskState) {
      return;
    }
    try {
      await rmfApi.tasksApi?.postResumeTaskTasksResumeTaskPost({
        type: 'resume_task_request',
        for_task: taskState.booking.id,
        labels: profile ? [profile.user.username] : undefined,
      });
      appController.showAlert('success', 'Task resume requested');
      AppEvents.refreshTaskApp.next();
    } catch (e) {
      appController.showAlert('error', `Failed to resume task: ${(e as Error).message}`);
    }
    setOpenConfirmDialog(false);
  }, [appController, taskState, rmfApi, profile]);

  return (
    <>
      {isResumable && userCanResumeTask ? (
        <Button onClick={() => setOpenConfirmDialog(true)} {...otherProps}>
          {buttonText ?? 'Resume Task'}
        </Button>
      ) : (
        <Tooltip
          title={
            !userCanResumeTask
              ? "You don't have permission to resume tasks."
              : 'Task is not paused.'
          }
        >
          <Button disabled sx={{ '&.Mui-disabled': { pointerEvents: 'auto' } }} {...otherProps}>
            {buttonText ?? 'Resume Task'}
          </Button>
        </Tooltip>
      )}
      {openConfirmDialog && (
        <ConfirmationDialog
          confirmText="Confirm"
          cancelText="Cancel"
          open={openConfirmDialog}
          title={`Resume task [${taskState?.booking.id || 'n/a'}]`}
          submitting={undefined}
          onClose={() => setOpenConfirmDialog(false)}
          onSubmit={handleResumeTaskClick}
        >
          <Typography>Are you sure you would like to resume this task?</Typography>
        </ConfirmationDialog>
      )}
    </>
  );
}
