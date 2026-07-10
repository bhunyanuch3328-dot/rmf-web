import { Button, ButtonProps, Tooltip, Typography } from '@mui/material';
import { TaskStateOutput as TaskState } from 'api-client';
import React from 'react';

import { useAppController, useRmfApi, useUserProfile } from '../../hooks';
import { Enforcer } from '../../services';
import { AppEvents } from '../app-events';
import { ConfirmationDialog } from '../confirmation-dialog';

export interface TaskStopButtonProp extends ButtonProps {
  taskId: string | null;
  buttonText?: string;
}

// Force-stops a task via `kill_task_request`. Unlike cancel, a killed task
// cannot be resumed.
export function TaskStopButton({
  taskId,
  buttonText,
  ...otherProps
}: TaskStopButtonProp): JSX.Element {
  const rmfApi = useRmfApi();
  const appController = useAppController();
  const profile = useUserProfile();

  const [taskState, setTaskState] = React.useState<TaskState | null>(null);
  const [openConfirmDialog, setOpenConfirmDialog] = React.useState(false);

  React.useEffect(() => {
    if (!taskId) {
      return;
    }
    const sub = rmfApi.getTaskStateObs(taskId).subscribe((state) => {
      setTaskState(state);
    });
    return () => sub.unsubscribe();
  }, [rmfApi, taskId]);

  const isTaskStoppable = (state: TaskState | null) => {
    return (
      state && state.status && !['canceled', 'killed', 'completed', 'failed'].includes(state.status)
    );
  };

  const userCanStopTask = profile && Enforcer.canStopTask(profile);

  function capitalizeFirstLetter(status: string): string {
    return status.charAt(0).toUpperCase() + status.slice(1);
  }

  const handleStopTaskClick = React.useCallback<React.MouseEventHandler>(async () => {
    if (!taskState) {
      return;
    }
    try {
      await rmfApi.tasksApi?.postKillTaskTasksKillTaskPost({
        type: 'kill_task_request',
        task_id: taskState.booking.id,
        labels: profile ? [profile.user.username] : undefined,
      });
      appController.showAlert('success', 'Task stop requested');
      AppEvents.taskSelect.next(null);
      AppEvents.refreshTaskApp.next();
    } catch (e) {
      appController.showAlert('error', `Failed to stop task: ${(e as Error).message}`);
    }
    setOpenConfirmDialog(false);
  }, [appController, taskState, rmfApi, profile]);

  return (
    <>
      {isTaskStoppable(taskState) && userCanStopTask ? (
        <Button onClick={() => setOpenConfirmDialog(true)} {...otherProps}>
          {buttonText ?? 'Stop Task'}
        </Button>
      ) : isTaskStoppable(taskState) && !userCanStopTask ? (
        <Tooltip title="You don't have permission to stop tasks.">
          <Button
            disabled
            sx={{
              '&.Mui-disabled': {
                pointerEvents: 'auto',
              },
            }}
            {...otherProps}
          >
            {buttonText ?? 'Stop Task'}
          </Button>
        </Tooltip>
      ) : (
        <Tooltip
          title={
            taskState && taskState.status
              ? `${capitalizeFirstLetter(taskState.status)} task cannot be stopped.`
              : `Task cannot be stopped.`
          }
        >
          <Button
            disabled
            sx={{
              '&.Mui-disabled': {
                pointerEvents: 'auto',
              },
            }}
            {...otherProps}
          >
            {buttonText ?? 'Stop Task'}
          </Button>
        </Tooltip>
      )}
      {openConfirmDialog && (
        <ConfirmationDialog
          confirmText="Confirm"
          cancelText="Cancel"
          open={openConfirmDialog}
          title={`Stop task [${taskState?.booking.id || 'n/a'}]`}
          submitting={undefined}
          onClose={() => {
            setOpenConfirmDialog(false);
          }}
          onSubmit={handleStopTaskClick}
        >
          <Typography>
            Are you sure you would like to forcibly stop this task? This cannot be undone.
          </Typography>
        </ConfirmationDialog>
      )}
    </>
  );
}
