import { Report } from '@mui/icons-material';
import {
  Box,
  Button,
  List,
  ListItemButton,
  ListItemIcon,
  ListItemText,
  Typography,
} from '@mui/material';
import { AlertRequest } from 'api-client';
import { formatDistance } from 'date-fns';
import React from 'react';

import { useRmfApi } from '../../hooks';
import { AppEvents } from '../app-events';
import { useLayerVisible } from './use-layer-visible';

const DefaultVisibleCount = 5;

export function MapAlertsPanel(): JSX.Element {
  const rmfApi = useRmfApi();
  const panelVisible = useLayerVisible('Robots & alerts panel');
  const [alerts, setAlerts] = React.useState<AlertRequest[]>([]);
  const [showAll, setShowAll] = React.useState(false);

  React.useEffect(() => {
    const refresh = async () => {
      const { data } = await rmfApi.alertsApi.getUnrespondedAlertsAlertsUnrespondedRequestsGet();
      setAlerts(
        data
          .filter((alert) => alert.display)
          .sort((a, b) => b.unix_millis_alert_time - a.unix_millis_alert_time),
      );
    };

    const subs = [
      rmfApi.alertRequestsObsStore.subscribe(refresh),
      rmfApi.alertResponsesObsStore.subscribe(refresh),
    ];
    refresh();
    return () => subs.forEach((sub) => sub.unsubscribe());
  }, [rmfApi]);

  const visibleAlerts = showAll ? alerts : alerts.slice(0, DefaultVisibleCount);

  if (!panelVisible) {
    return (
      <Box
        sx={{
          height: '100%',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
        }}
      >
        <Typography variant="body2" color="text.secondary">
          Hidden — enable &quot;Robots &amp; alerts panel&quot; in the Map&apos;s Layers menu to
          show
        </Typography>
      </Box>
    );
  }

  return (
    <Box sx={{ height: '100%', overflow: 'auto' }}>
      {alerts.length > DefaultVisibleCount && (
        <Box display="flex" justifyContent="flex-end" px={1} pt={0.5}>
          <Button size="small" onClick={() => setShowAll((prev) => !prev)}>
            {showAll ? 'Show less' : 'View all'}
          </Button>
        </Box>
      )}
      <List dense disablePadding>
        {visibleAlerts.length === 0 ? (
          <Box px={2} py={1}>
            <Typography variant="body2" color="text.secondary">
              No unacknowledged alerts
            </Typography>
          </Box>
        ) : (
          visibleAlerts.map((alert) => (
            <ListItemButton key={alert.id} onClick={() => AppEvents.pushAlert.next(alert)} divider>
              <ListItemIcon sx={{ minWidth: 36 }}>
                <Report color="error" />
              </ListItemIcon>
              <ListItemText
                primary={alert.title}
                secondary={alert.subtitle}
                primaryTypographyProps={{ variant: 'body2', fontWeight: 'bold' }}
                secondaryTypographyProps={{ variant: 'caption' }}
              />
              <Typography variant="caption" color="text.secondary" whiteSpace="nowrap" pl={1}>
                {formatDistance(new Date(), new Date(alert.unix_millis_alert_time))} ago
              </Typography>
            </ListItemButton>
          ))
        )}
      </List>
    </Box>
  );
}

export default MapAlertsPanel;
