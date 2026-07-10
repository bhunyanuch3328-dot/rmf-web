import { Autocomplete, Grid, TextField, useTheme } from '@mui/material';
import React from 'react';

import { TaskBookingLabels } from '../booking-label';
import { TaskDefinition } from '../task-form';
import { isNonEmptyString } from './utils';

export const PerformDeliveryTaskDefinition: TaskDefinition = {
  taskDefinitionId: 'perform_delivery',
  taskDisplayName: 'Delivery (Perform)',
  requestCategory: 'compose',
  scheduleEventColor: undefined,
};

// Presets shown in the Load Type field, matching the `--load-type` help text
// in dispatch_perform_common.py ("such as crate, pallet, or eurobin"). The
// field is freeSolo so any custom value accepted by a fleet's
// `rmf_fleet.delivery_load_types` config can still be entered.
export const DefaultLoadTypeOptions = ['eurobin', 'crate', 'pallet'];

interface PerformActionActivity {
  category: string;
  description: {
    unix_millis_action_duration_estimate: number;
    category: string;
    expected_finish_location: string;
    description: {
      id: string;
      load_type: string;
      pickup_location: string;
      dropoff_location: string;
    };
    use_tool_sink: boolean;
  };
}

export interface PerformDeliveryTaskDescription {
  category: string;
  description: {
    id: string;
    load_type: string;
    pickup_location: string;
    dropoff_location: string;
  };
  phases: [
    {
      activity: {
        category: string;
        description: {
          activities: [PerformActionActivity];
        };
      };
    },
  ];
}

// Mirrors `make_perform_description` in dispatch_perform_common.py.
export function makePerformDeliveryDescription(
  id: string,
  loadType: string,
  pickup: string,
  dropoff: string,
): PerformDeliveryTaskDescription {
  const category = PerformDeliveryTaskDefinition.taskDefinitionId;
  const actionDescription = {
    id,
    load_type: loadType,
    pickup_location: pickup,
    dropoff_location: dropoff,
  };

  const performAction: PerformActionActivity = {
    category: 'perform_action',
    description: {
      unix_millis_action_duration_estimate: 60000,
      category,
      expected_finish_location: dropoff,
      description: actionDescription,
      use_tool_sink: false,
    },
  };

  return {
    category,
    description: actionDescription,
    phases: [
      {
        activity: {
          category: 'sequence',
          description: { activities: [performAction] },
        },
      },
    ],
  };
}

export function makeDefaultPerformDeliveryTaskDescription(): PerformDeliveryTaskDescription {
  return makePerformDeliveryDescription('', 'eurobin', '', '');
}

export function makePerformDeliveryTaskBookingLabel(
  task_description: PerformDeliveryTaskDescription,
): TaskBookingLabels {
  return {
    task_definition_id: PerformDeliveryTaskDefinition.taskDefinitionId,
    pickup: task_description.description.pickup_location,
    destination: task_description.description.dropoff_location,
    task_id: task_description.description.id,
    load_type: task_description.description.load_type,
  };
}

export function makePerformDeliveryTaskShortDescription(
  desc: PerformDeliveryTaskDescription,
  displayName?: string,
): string {
  return `[${displayName ?? PerformDeliveryTaskDefinition.taskDisplayName}] Task [${
    desc.description.id
  }] load [${desc.description.load_type}] from [${desc.description.pickup_location}] to [${
    desc.description.dropoff_location
  }]`;
}

export function isPerformDeliveryTaskDescriptionValid(
  taskDescription: PerformDeliveryTaskDescription,
): boolean {
  const desc = taskDescription.description;
  return (
    isNonEmptyString(desc.id) &&
    isNonEmptyString(desc.load_type) &&
    isNonEmptyString(desc.pickup_location) &&
    isNonEmptyString(desc.dropoff_location)
  );
}

export interface PerformDeliveryTaskFormProps {
  taskDesc: PerformDeliveryTaskDescription;
  waypoints: string[];
  loadTypeOptions?: string[];
  onChange(taskDesc: PerformDeliveryTaskDescription): void;
  onValidate(valid: boolean): void;
}

export function PerformDeliveryTaskForm({
  taskDesc,
  waypoints = [],
  loadTypeOptions = DefaultLoadTypeOptions,
  onChange,
  onValidate,
}: PerformDeliveryTaskFormProps): React.JSX.Element {
  const theme = useTheme();
  const desc = taskDesc.description;

  const onInputChange = (newDesc: PerformDeliveryTaskDescription) => {
    onValidate(isPerformDeliveryTaskDescriptionValid(newDesc));
    onChange(newDesc);
  };

  const updateDescription = (patch: Partial<PerformDeliveryTaskDescription['description']>) => {
    onInputChange(
      makePerformDeliveryDescription(
        patch.id ?? desc.id,
        patch.load_type ?? desc.load_type,
        patch.pickup_location ?? desc.pickup_location,
        patch.dropoff_location ?? desc.dropoff_location,
      ),
    );
  };

  return (
    <Grid container spacing={theme.spacing(2)} justifyContent="center" alignItems="center">
      <Grid item xs={6}>
        <TextField
          id="task-id"
          data-testid="task-id"
          fullWidth
          label="Task ID"
          helperText="Business id, e.g. eurobin_001"
          value={desc.id}
          required
          onChange={(ev) => updateDescription({ id: ev.target.value })}
        />
      </Grid>
      <Grid item xs={6}>
        <Autocomplete
          id="load-type"
          data-testid="load-type"
          freeSolo
          fullWidth
          options={loadTypeOptions}
          value={desc.load_type}
          onInputChange={(_ev, newValue) => updateDescription({ load_type: newValue ?? '' })}
          renderInput={(params) => (
            <TextField
              {...params}
              label="Load Type"
              helperText="e.g. eurobin, crete, pallet, or a custom value"
              required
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
          options={waypoints}
          value={desc.pickup_location}
          onInputChange={(_ev, newValue) => updateDescription({ pickup_location: newValue ?? '' })}
          renderInput={(params) => <TextField {...params} label="Pickup Location" required />}
        />
      </Grid>
      <Grid item xs={6}>
        <Autocomplete
          id="dropoff-location"
          data-testid="dropoff-location"
          freeSolo
          fullWidth
          options={waypoints}
          value={desc.dropoff_location}
          onInputChange={(_ev, newValue) => updateDescription({ dropoff_location: newValue ?? '' })}
          renderInput={(params) => <TextField {...params} label="Dropoff Location" required />}
        />
      </Grid>
    </Grid>
  );
}
