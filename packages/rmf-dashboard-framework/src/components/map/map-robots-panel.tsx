import {
  Box,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  Typography,
  useTheme,
} from '@mui/material';
import {
  ApiServerModelsRmfApiRobotStateStatus as Status,
  BuildingMap,
  TaskStateOutput as TaskState,
} from 'api-client';
import React from 'react';

import { useRmfApi } from '../../hooks';
import { LinearProgressBar } from '../robots/linear-progress-bar';
import { RobotSummary } from '../robots/robot-summary';
import { RobotTableData } from '../robots/robot-table-datagrid';
import { robotStatusToUpperCase } from '../robots/utils';
import { useLayerVisible } from './use-layer-visible';

const RefreshInterval = 5000;
// Vertices further than this from a robot's reported (x, y) are not considered
// its "current" node; matches the tolerance used for lane highlighting in map.tsx.
const NEAREST_NODE_MAX_DISTANCE = 3;

interface RobotRow extends RobotTableData {
  currentNode: string;
  taskLabel: string;
}

function findNearestNodeName(
  buildingMap: BuildingMap | null,
  levelName: string | null | undefined,
  x: number,
  y: number,
): string {
  if (!buildingMap || !levelName) {
    return '-';
  }
  const level = buildingMap.levels.find((l) => l.name === levelName);
  if (!level) {
    return '-';
  }
  let nearestName: string | undefined;
  let nearestDist = NEAREST_NODE_MAX_DISTANCE;
  for (const graph of level.nav_graphs) {
    for (const vertex of graph.vertices) {
      if (!vertex.name) {
        continue;
      }
      const dist = Math.hypot(vertex.x - x, vertex.y - y);
      if (dist < nearestDist) {
        nearestDist = dist;
        nearestName = vertex.name;
      }
    }
  }
  return nearestName ?? '-';
}

function humanizeCategory(category?: string | null): string {
  if (!category) {
    return '-';
  }
  return category.replace(/[_-]+/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase());
}

function useStatusColor() {
  const theme = useTheme();
  return (status?: Status | null, decommissioned?: boolean): string => {
    if (decommissioned) {
      return theme.palette.action.disabled;
    }
    switch (status) {
      case Status.Error:
        return theme.palette.error.main;
      case Status.Offline:
      case Status.Uninitialized:
        return theme.palette.action.disabled;
      case Status.Charging:
        return theme.palette.info.main;
      case Status.Working:
        return theme.palette.success.main;
      default:
        return theme.palette.warning.main;
    }
  };
}

export function MapRobotsPanel(): JSX.Element {
  const rmfApi = useRmfApi();
  const statusColor = useStatusColor();
  const visible = useLayerVisible('Robots & alerts panel');
  const [buildingMap, setBuildingMap] = React.useState<BuildingMap | null>(null);
  const [rows, setRows] = React.useState<RobotRow[]>([]);
  const [openRobotSummary, setOpenRobotSummary] = React.useState(false);
  const [selectedRobot, setSelectedRobot] = React.useState<RobotTableData>();

  React.useEffect(() => {
    const sub = rmfApi.buildingMapObs.subscribe(setBuildingMap);
    return () => sub.unsubscribe();
  }, [rmfApi]);

  React.useEffect(() => {
    let cancel = false;

    const refresh = async () => {
      const fleets = (await rmfApi.fleetsApi.getFleetsFleetsGet()).data;
      const taskIds = fleets.flatMap((fleet) =>
        fleet.robots
          ? Object.values(fleet.robots)
              .map((robot) => robot.task_id)
              .filter((id): id is string => !!id)
          : [],
      );
      const tasks =
        taskIds.length > 0
          ? (await rmfApi.tasksApi.queryTaskStatesTasksGet(taskIds.join(','))).data.reduce(
              (acc, task) => {
                acc[task.booking.id] = task;
                return acc;
              },
              {} as Record<string, TaskState>,
            )
          : {};

      if (cancel) {
        return;
      }

      const newRows: RobotRow[] = fleets.flatMap((fleet) => {
        if (!fleet.name || !fleet.robots) {
          return [];
        }
        const fleetName = fleet.name;
        return Object.entries(fleet.robots).map(([name, robot]) => {
          const task = robot.task_id ? tasks[robot.task_id] : undefined;
          const currentNode = robot.location
            ? findNearestNodeName(
                buildingMap,
                robot.location.map,
                robot.location.x,
                robot.location.y,
              )
            : '-';
          return {
            fleet: fleetName,
            name,
            status: robot.status || undefined,
            battery: robot.battery ? +robot.battery.toFixed(2) : undefined,
            estFinishTime: task?.unix_millis_finish_time || undefined,
            lastUpdateTime: robot.unix_millis_time || undefined,
            level: robot.location?.map || 'n/a',
            commission: robot.commission || undefined,
            currentNode,
            taskLabel: task ? humanizeCategory(task.category) : '-',
          };
        });
      });
      setRows(newRows);
    };

    refresh();
    const interval = window.setInterval(refresh, RefreshInterval);
    return () => {
      cancel = true;
      clearInterval(interval);
    };
  }, [rmfApi, buildingMap]);

  if (!visible) {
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
    <TableContainer sx={{ height: '100%' }}>
      <Table size="small" stickyHeader>
        <TableHead>
          <TableRow>
            <TableCell>ID</TableCell>
            <TableCell>Status</TableCell>
            <TableCell>Battery</TableCell>
            <TableCell>Current Node</TableCell>
            <TableCell>Task</TableCell>
          </TableRow>
        </TableHead>
        <TableBody>
          {rows.length === 0 ? (
            <TableRow>
              <TableCell colSpan={5}>
                <Typography variant="body2" color="text.secondary">
                  No robots online
                </Typography>
              </TableCell>
            </TableRow>
          ) : (
            rows.map((row) => {
              const decommissioned = row.commission && row.commission.dispatch_tasks === false;
              return (
                <TableRow
                  key={`${row.fleet}/${row.name}`}
                  hover
                  onClick={() => {
                    setSelectedRobot(row);
                    setOpenRobotSummary(true);
                  }}
                  sx={{ cursor: 'pointer' }}
                >
                  <TableCell>
                    <Typography variant="body2" fontWeight="bold">
                      {row.name}
                    </Typography>
                  </TableCell>
                  <TableCell>
                    <Box display="flex" alignItems="center" gap={0.75}>
                      <Box
                        sx={{
                          width: 8,
                          height: 8,
                          borderRadius: '50%',
                          bgcolor: statusColor(row.status, !!decommissioned),
                        }}
                      />
                      <Typography variant="body2">
                        {decommissioned
                          ? 'DECOMMISSIONED'
                          : row.status
                            ? robotStatusToUpperCase(row.status)
                            : 'UNKNOWN'}
                      </Typography>
                    </Box>
                  </TableCell>
                  <TableCell sx={{ minWidth: 120 }}>
                    <LinearProgressBar value={(row.battery ?? 0) * 100} />
                  </TableCell>
                  <TableCell>{row.currentNode}</TableCell>
                  <TableCell>{row.taskLabel}</TableCell>
                </TableRow>
              );
            })
          )}
        </TableBody>
      </Table>
      {openRobotSummary && selectedRobot && (
        <RobotSummary robot={selectedRobot} onClose={() => setOpenRobotSummary(false)} />
      )}
    </TableContainer>
  );
}

export default MapRobotsPanel;
