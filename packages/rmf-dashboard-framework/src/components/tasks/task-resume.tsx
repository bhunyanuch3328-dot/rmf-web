import { Button, ButtonProps, Tooltip } from '@mui/material';
import { TaskStateOutput as TaskState } from 'api-client';
import React from 'react';

import { useAppController, useRmfApi, useUserProfile } from '../../hooks';
import { Enforcer } from '../../services';
import { AppEvents } from '../app-events';

export interface TaskResumeButtonProp extends ButtonProps {
  taskId: string | null;
  buttonText?: string;
}

// Resumes a previously interrupted task via `resume_task_request`. Not
// destructive, so this fires immediately without a confirmation step.
export function TaskResumeButton({
  taskId,
  buttonText,
  ...otherProps
}: TaskResumeButtonProp): JSX.Element {
  const rmfApi = useRmfApi();
  const appController = useAppController();
  const profile = useUserProfile();

  const [taskState, setTaskState] = React.useState<TaskState | null>(null);
  const [submitting, setSubmitting] = React.useState(false);

  React.useEffect(() => {
    if (!taskId) {
      return;
    }
    const sub = rmfApi.getTaskStateObs(taskId).subscribe((state) => {
      setTaskState(state);
    });
    return () => sub.unsubscribe();
  }, [rmfApi, taskId]);

  const isTaskResumable = (state: TaskState | null) => {
    return (
      state && state.status && !['canceled', 'killed', 'completed', 'failed'].includes(state.status)
    );
  };

  const userCanResumeTask = profile && Enforcer.canResumeTask(profile);

  function capitalizeFirstLetter(status: string): string {
    return status.charAt(0).toUpperCase() + status.slice(1);
  }

  const handleResumeTaskClick = React.useCallback<React.MouseEventHandler>(async () => {
    if (!taskState) {
      return;
    }
    try {
      setSubmitting(true);
      await rmfApi.tasksApi?.postResumeTaskTasksResumeTaskPost({
        type: 'resume_task_request',
        for_task: taskState.booking.id,
        labels: profile ? [profile.user.username] : undefined,
      });
      appController.showAlert('success', 'Task resume requested');
      AppEvents.refreshTaskApp.next();
    } catch (e) {
      appController.showAlert('error', `Failed to resume task: ${(e as Error).message}`);
    } finally {
      setSubmitting(false);
    }
  }, [appController, taskState, rmfApi, profile]);

  return isTaskResumable(taskState) && userCanResumeTask ? (
    <Button onClick={handleResumeTaskClick} disabled={submitting} {...otherProps}>
      {buttonText ?? 'Resume Task'}
    </Button>
  ) : isTaskResumable(taskState) && !userCanResumeTask ? (
    <Tooltip title="You don't have permission to resume tasks.">
      <Button
        disabled
        sx={{
          '&.Mui-disabled': {
            pointerEvents: 'auto',
          },
        }}
        {...otherProps}
      >
        {buttonText ?? 'Resume Task'}
      </Button>
    </Tooltip>
  ) : (
    <Tooltip
      title={
        taskState && taskState.status
          ? `${capitalizeFirstLetter(taskState.status)} task cannot be resumed.`
          : `Task cannot be resumed.`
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
        {buttonText ?? 'Resume Task'}
      </Button>
    </Tooltip>
  );
}
