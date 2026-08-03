import { Assignment, SmartToy, Warning } from '@mui/icons-material';
import { Box, Typography, useTheme } from '@mui/material';
import { ApiServerModelsRmfApiRobotStateStatus as Status } from 'api-client';
import React from 'react';

import { useRmfApi } from '../../hooks';

const RefreshInterval = 5000;
const QueryLimit = 500;
// Tasks in these statuses are actively being worked on right now — matches the
// "active" bucket used elsewhere in this codebase (e.g. the /task/* external
// API's map_simple_status), narrower than task-stop-all.tsx's ActiveStatuses
// (which also includes queued/error, not really "in progress").
const RunningTaskStatuses = ['underway', 'standby', 'blocked', 'delayed'];
const OfflineStatuses = new Set<Status>([Status.Offline, Status.Uninitialized, Status.Shutdown]);

interface StatCardProps {
  icon: React.ReactNode;
  iconColor: string;
  label: string;
  value: number;
  caption: string;
  captionColor: string;
}

function StatCard({ icon, iconColor, label, value, caption, captionColor }: StatCardProps) {
  return (
    <Box
      sx={{
        display: 'flex',
        alignItems: 'center',
        gap: 2,
        flex: 1,
        px: 2,
        py: 1.5,
        borderRadius: 2,
        bgcolor: 'background.paper',
      }}
    >
      <Box
        sx={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          width: 48,
          height: 48,
          borderRadius: '50%',
          bgcolor: `${iconColor}.main`,
          color: `${iconColor}.contrastText`,
          flexShrink: 0,
        }}
      >
        {icon}
      </Box>
      <Box>
        <Typography variant="body2" color="text.secondary">
          {label}
        </Typography>
        <Typography variant="h5" fontWeight="bold" lineHeight={1.2}>
          {value}
        </Typography>
        <Typography variant="caption" sx={{ color: captionColor }}>
          {caption}
        </Typography>
      </Box>
    </Box>
  );
}

export function MapOverviewPanel(): JSX.Element {
  const rmfApi = useRmfApi();
  const theme = useTheme();
  const [activeRobots, setActiveRobots] = React.useState(0);
  const [runningTasks, setRunningTasks] = React.useState(0);
  const [alertCount, setAlertCount] = React.useState(0);

  React.useEffect(() => {
    let cancel = false;

    const refresh = async () => {
      const fleets = (await rmfApi.fleetsApi.getFleetsFleetsGet()).data;
      const robots = fleets.flatMap((fleet) => (fleet.robots ? Object.values(fleet.robots) : []));
      const onlineCount = robots.filter(
        (robot) => robot.status && !OfflineStatuses.has(robot.status),
      ).length;

      const tasksResp = await rmfApi.tasksApi.queryTaskStatesTasksGet(
        undefined,
        undefined,
        undefined,
        undefined,
        RunningTaskStatuses.join(','),
        undefined,
        undefined,
        undefined,
        undefined,
        QueryLimit,
        0,
        undefined,
      );

      const alertsResp = await rmfApi.alertsApi.getUnrespondedAlertsAlertsUnrespondedRequestsGet();
      const alerts = alertsResp.data.filter((alert) => alert.display);

      if (cancel) {
        return;
      }
      setActiveRobots(onlineCount);
      setRunningTasks(tasksResp.data.length);
      setAlertCount(alerts.length);
    };

    refresh();
    const interval = window.setInterval(refresh, RefreshInterval);
    const subs = [
      rmfApi.alertRequestsObsStore.subscribe(refresh),
      rmfApi.alertResponsesObsStore.subscribe(refresh),
    ];
    return () => {
      cancel = true;
      clearInterval(interval);
      subs.forEach((sub) => sub.unsubscribe());
    };
  }, [rmfApi]);

  return (
    <Box sx={{ height: '100%', display: 'flex', gap: 2, p: 2 }}>
      <StatCard
        icon={<SmartToy />}
        iconColor="primary"
        label="Active Robots"
        value={activeRobots}
        caption="Online"
        captionColor={theme.palette.success.main}
      />
      <StatCard
        icon={<Assignment />}
        iconColor="warning"
        label="Running Tasks"
        value={runningTasks}
        caption="In Progress"
        captionColor={theme.palette.success.main}
      />
      <StatCard
        icon={<Warning />}
        iconColor="error"
        label="Alerts"
        value={alertCount}
        caption={alertCount > 0 ? 'Requires Attention' : 'All clear'}
        captionColor={alertCount > 0 ? theme.palette.error.main : theme.palette.text.secondary}
      />
    </Box>
  );
}

export default MapOverviewPanel;
