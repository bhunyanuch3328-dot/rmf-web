import { Autocomplete, Grid, TextField, useTheme } from '@mui/material';
import React from 'react';

import { TaskBookingLabels } from '../booking-label';
import { TaskDefinition } from '../task-form';
import { isNonEmptyString } from './utils';

export const PerformDeliveryTaskDefinition: TaskDefinition = {
  taskDefinitionId: 'perform_delivery',
  taskDisplayName: 'Delivery (Perform Action)',
  requestCategory: 'compose',
  scheduleEventColor: undefined,
};

export interface PerformActionDescription {
  id: string;
  load_type: string;
  pickup_location: string;
  dropoff_location: string;
}

interface PerformActionActivity {
  category: string;
  description: {
    unix_millis_action_duration_estimate: number;
    category: string;
    expected_finish_location: string;
    description: PerformActionDescription;
    use_tool_sink: boolean;
  };
}

interface PerformDeliveryPhase {
  activity: {
    category: string;
    description: {
      activities: [PerformActionActivity];
    };
  };
}

export interface PerformDeliveryTaskDescription {
  category: string;
  description: PerformActionDescription;
  phases: [PerformDeliveryPhase];
}

export function makeDefaultPerformDeliveryTaskDescription(): PerformDeliveryTaskDescription {
  const actionDescription: PerformActionDescription = {
    id: '',
    load_type: 'eurobin',
    pickup_location: '',
    dropoff_location: '',
  };
  return {
    category: PerformDeliveryTaskDefinition.taskDefinitionId,
    description: actionDescription,
    phases: [
      {
        activity: {
          category: 'sequence',
          description: {
            activities: [
              {
                category: 'perform_action',
                description: {
                  unix_millis_action_duration_estimate: 60000,
                  category: PerformDeliveryTaskDefinition.taskDefinitionId,
                  expected_finish_location: '',
                  description: actionDescription,
                  use_tool_sink: false,
                },
              },
            ],
          },
        },
      },
    ],
  };
}

export function performDeliveryUpdateField<K extends keyof PerformActionDescription>(
  taskDescription: PerformDeliveryTaskDescription,
  field: K,
  value: PerformActionDescription[K],
): PerformDeliveryTaskDescription {
  const description: PerformActionDescription = { ...taskDescription.description, [field]: value };
  const activity = taskDescription.phases[0].activity.description.activities[0];
  return {
    ...taskDescription,
    description,
    phases: [
      {
        activity: {
          ...taskDescription.phases[0].activity,
          description: {
            activities: [
              {
                ...activity,
                description: {
                  ...activity.description,
                  description,
                  expected_finish_location:
                    field === 'dropoff_location'
                      ? (value as string)
                      : activity.description.expected_finish_location,
                },
              },
            ],
          },
        },
      },
    ],
  };
}

export function makePerformDeliveryTaskBookingLabel(
  taskDescription: PerformDeliveryTaskDescription,
): TaskBookingLabels {
  return {
    task_definition_id: PerformDeliveryTaskDefinition.taskDefinitionId,
    delivery_id: taskDescription.description.id,
    pickup: taskDescription.description.pickup_location,
    destination: taskDescription.description.dropoff_location,
    payload: taskDescription.description.load_type,
  };
}

export function makePerformDeliveryTaskShortDescription(
  desc: PerformDeliveryTaskDescription,
  taskDisplayName?: string,
): string {
  try {
    return `[${taskDisplayName ?? PerformDeliveryTaskDefinition.taskDisplayName}] id [${
      desc.description.id
    }] load [${desc.description.load_type}] from [${desc.description.pickup_location}] to [${
      desc.description.dropoff_location
    }]`;
  } catch (_e) {
    return '[Unknown] perform delivery task';
  }
}

export function isPerformDeliveryTaskDescriptionValid(
  taskDescription: PerformDeliveryTaskDescription,
  pickupPoints: string[],
  dropoffPoints: string[],
): boolean {
  const desc = taskDescription.description;
  return (
    isNonEmptyString(desc.id) &&
    isNonEmptyString(desc.load_type) &&
    isNonEmptyString(desc.pickup_location) &&
    pickupPoints.includes(desc.pickup_location) &&
    isNonEmptyString(desc.dropoff_location) &&
    dropoffPoints.includes(desc.dropoff_location)
  );
}

interface PerformDeliveryTaskFormProps {
  taskDesc: PerformDeliveryTaskDescription;
  pickupPoints: Record<string, string>;
  dropoffPoints: Record<string, string>;
  onChange(taskDesc: PerformDeliveryTaskDescription): void;
  onValidate(valid: boolean): void;
}

export function PerformDeliveryTaskForm({
  taskDesc,
  pickupPoints = {},
  dropoffPoints = {},
  onChange,
  onValidate,
}: PerformDeliveryTaskFormProps): React.JSX.Element {
  const theme = useTheme();
  const onInputChange = (desc: PerformDeliveryTaskDescription) => {
    onValidate(
      isPerformDeliveryTaskDescriptionValid(
        desc,
        Object.keys(pickupPoints),
        Object.keys(dropoffPoints),
      ),
    );
    onChange(desc);
  };

  return (
    <Grid container spacing={theme.spacing(2)} justifyContent="left" alignItems="center">
      <Grid item xs={4}>
        <TextField
          id="delivery-id"
          data-testid="delivery-id"
          fullWidth
          label="Delivery ID"
          required
          value={taskDesc.description.id}
          error={!isNonEmptyString(taskDesc.description.id)}
          onChange={(ev) =>
            onInputChange(performDeliveryUpdateField(taskDesc, 'id', ev.target.value))
          }
        />
      </Grid>
      <Grid item xs={4}>
        <Autocomplete
          id="load-type"
          data-testid="load-type"
          freeSolo
          fullWidth
          options={['eurobin', 'crate', 'pallet']}
          value={taskDesc.description.load_type}
          onInputChange={(_ev, newValue) =>
            onInputChange(performDeliveryUpdateField(taskDesc, 'load_type', newValue))
          }
          onBlur={(ev) =>
            onInputChange(
              performDeliveryUpdateField(
                taskDesc,
                'load_type',
                (ev.target as HTMLInputElement).value,
              ),
            )
          }
          renderInput={(params) => (
            <TextField
              {...params}
              label="Load Type"
              required
              error={!isNonEmptyString(taskDesc.description.load_type)}
            />
          )}
        />
      </Grid>
      <Grid item xs={6}>
        <Autocomplete
          id="pickup-location"
          data-testid="pickup-location"
          freeSolo
          fullWidth
          options={Object.keys(pickupPoints).sort()}
          value={taskDesc.description.pickup_location}
          onInputChange={(_ev, newValue) =>
            onInputChange(performDeliveryUpdateField(taskDesc, 'pickup_location', newValue))
          }
          onBlur={(ev) =>
            onInputChange(
              performDeliveryUpdateField(
                taskDesc,
                'pickup_location',
                (ev.target as HTMLInputElement).value,
              ),
            )
          }
          renderInput={(params) => (
            <TextField
              {...params}
              label="Pickup Location"
              required
              error={!Object.keys(pickupPoints).includes(taskDesc.description.pickup_location)}
            />
          )}
        />
      </Grid>
      <Grid item xs={6}>
        <Autocomplete
          id="dropoff-location"
          data-testid="dropoff-location"
          freeSolo
          fullWidth
          options={Object.keys(dropoffPoints).sort()}
          value={taskDesc.description.dropoff_location}
          onInputChange={(_ev, newValue) =>
            onInputChange(performDeliveryUpdateField(taskDesc, 'dropoff_location', newValue))
          }
          onBlur={(ev) =>
            onInputChange(
              performDeliveryUpdateField(
                taskDesc,
                'dropoff_location',
                (ev.target as HTMLInputElement).value,
              ),
            )
          }
          renderInput={(params) => (
            <TextField
              {...params}
              label="Dropoff Location"
              required
              error={!Object.keys(dropoffPoints).includes(taskDesc.description.dropoff_location)}
            />
          )}
        />
      </Grid>
    </Grid>
  );
}
