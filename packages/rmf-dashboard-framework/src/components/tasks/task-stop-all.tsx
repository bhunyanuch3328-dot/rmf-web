import { Button, ButtonProps, Tooltip, Typography } from '@mui/material';
import React from 'react';

import { useAppController, useRmfApi, useUserProfile } from '../../hooks';
import { Enforcer } from '../../services';
import { AppEvents } from '../app-events';
import { ConfirmationDialog } from '../confirmation-dialog';

const ActiveStatuses = ['queued', 'standby', 'underway', 'blocked', 'delayed', 'error'];
const QueryLimit = 500;

export function StopAllTasksButton(otherProps: ButtonProps): JSX.Element {
  const rmfApi = useRmfApi();
  const appController = useAppController();
  const profile = useUserProfile();
  const [openConfirmDialog, setOpenConfirmDialog] = React.useState(false);
  const [submitting, setSubmitting] = React.useState(false);

  const userCanStopAllTasks = profile && Enforcer.canCancelTask(profile);

  const handleStopAllClick = React.useCallback<React.MouseEventHandler>(async () => {
    setSubmitting(true);
    try {
      const resp = await rmfApi.tasksApi.queryTaskStatesTasksGet(
        undefined,
        undefined,
        undefined,
        undefined,
        ActiveStatuses.join(','),
        undefined,
        undefined,
        undefined,
        undefined,
        QueryLimit,
        0,
        undefined,
        undefined,
      );
      const activeTasks = resp.data;
      const results = await Promise.allSettled(
        activeTasks.map((task) =>
          rmfApi.tasksApi.postCancelTaskTasksCancelTaskPost({
            type: 'cancel_task_request',
            task_id: task.booking.id,
            labels: profile ? [profile.user.username] : undefined,
          }),
        ),
      );
      const failedCount = results.filter((r) => r.status === 'rejected').length;
      if (failedCount === 0) {
        appController.showAlert('success', `Stop requested for ${activeTasks.length} task(s)`);
      } else {
        appController.showAlert(
          'error',
          `Stopped ${activeTasks.length - failedCount}/${activeTasks.length} task(s), ${failedCount} failed`,
        );
      }
      AppEvents.refreshTaskApp.next();
    } catch (e) {
      appController.showAlert('error', `Failed to stop all tasks: ${(e as Error).message}`);
    }
    setSubmitting(false);
    setOpenConfirmDialog(false);
  }, [appController, rmfApi, profile]);

  return (
    <>
      {userCanStopAllTasks ? (
        <Button onClick={() => setOpenConfirmDialog(true)} {...otherProps}>
          Stop All Tasks
        </Button>
      ) : (
        <Tooltip title="You don't have permission to stop tasks.">
          <Button disabled sx={{ '&.Mui-disabled': { pointerEvents: 'auto' } }} {...otherProps}>
            Stop All Tasks
          </Button>
        </Tooltip>
      )}
      {openConfirmDialog && (
        <ConfirmationDialog
          confirmText="Confirm"
          cancelText="Cancel"
          open={openConfirmDialog}
          title="Stop all tasks"
          submitting={submitting}
          onClose={() => setOpenConfirmDialog(false)}
          onSubmit={handleStopAllClick}
        >
          <Typography>
            Are you sure you would like to stop every queued, standby, or in-progress task? This
            cannot be undone.
          </Typography>
        </ConfirmationDialog>
      )}
    </>
  );
}
