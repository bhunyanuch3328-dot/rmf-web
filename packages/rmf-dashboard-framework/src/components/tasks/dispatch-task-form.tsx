import {
  Autocomplete,
  Button,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  MenuItem,
  Stack,
  TextField,
} from '@mui/material';
import React from 'react';

import { useRmfApi, useTaskFormData } from '../../hooks';

export interface DispatchTaskFormProps {
  open: boolean;
  onClose: () => void;
  onSuccess?: () => void;
}

type Category = 'perform_pickup' | 'perform_dropoff' | 'perform_delivery';

const categoryOptions: { value: Category; label: string }[] = [
  { value: 'perform_pickup', label: 'Pickup' },
  { value: 'perform_dropoff', label: 'Dropoff' },
  { value: 'perform_delivery', label: 'Delivery' },
];

export const DispatchTaskForm = React.memo((props: DispatchTaskFormProps) => {
  const { open, onClose, onSuccess } = props;
  const rmfApi = useRmfApi();
  const { waypointNames } = useTaskFormData(rmfApi);

  const [category, setCategory] = React.useState<Category>('perform_delivery');
  const [pickupLocation, setPickupLocation] = React.useState('');
  const [dropoffLocation, setDropoffLocation] = React.useState('');
  const [loadType, setLoadType] = React.useState('eurobin');
  const [taskId, setTaskId] = React.useState('');
  const [submitting, setSubmitting] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);

  const resetForm = () => {
    setCategory('perform_delivery');
    setPickupLocation('');
    setDropoffLocation('');
    setLoadType('eurobin');
    setTaskId('');
    setError(null);
  };

  const handleClose = () => {
    resetForm();
    onClose();
  };

  const handleSubmit = async () => {
    if (!pickupLocation || !dropoffLocation) {
      setError('กรุณากรอก node เริ่มต้นและ node สิ้นสุด');
      return;
    }

    setSubmitting(true);
    setError(null);
    try {
      await rmfApi.postDispatchTask({
        category,
        description: {
          load_type: loadType,
          pickup_location: pickupLocation,
          dropoff_location: dropoffLocation,
          ...(taskId ? { id: taskId } : {}),
        },
        ...(taskId ? { task_id: taskId } : {}),
      });
      onSuccess && onSuccess();
      handleClose();
    } catch (e) {
      setError(`ส่ง task ไม่สำเร็จ: ${(e as Error).message}`);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Dialog open={open} onClose={handleClose} fullWidth maxWidth="sm">
      <DialogTitle>Dispatch Task</DialogTitle>
      <DialogContent>
        <Stack spacing={2} sx={{ mt: 1 }}>
          <TextField
            select
            label="Category"
            value={category}
            onChange={(e) => setCategory(e.target.value as Category)}
            fullWidth
          >
            {categoryOptions.map((opt) => (
              <MenuItem key={opt.value} value={opt.value}>
                {opt.label}
              </MenuItem>
            ))}
          </TextField>
          <Autocomplete
            id="dispatch-pickup-location"
            data-testid="dispatch-pickup-location"
            freeSolo
            fullWidth
            options={waypointNames}
            value={pickupLocation}
            onChange={(_ev, newValue) => setPickupLocation(newValue ?? '')}
            onInputChange={(_ev, newValue) => setPickupLocation(newValue)}
            renderInput={(params) => (
              <TextField {...params} label="Pickup Node (จุดเริ่มต้น)" required fullWidth />
            )}
          />
          <Autocomplete
            id="dispatch-dropoff-location"
            data-testid="dispatch-dropoff-location"
            freeSolo
            fullWidth
            options={waypointNames}
            value={dropoffLocation}
            onChange={(_ev, newValue) => setDropoffLocation(newValue ?? '')}
            onInputChange={(_ev, newValue) => setDropoffLocation(newValue)}
            renderInput={(params) => (
              <TextField {...params} label="Dropoff Node (จุดสิ้นสุด)" required fullWidth />
            )}
          />
          <TextField
            label="Load Type"
            value={loadType}
            onChange={(e) => setLoadType(e.target.value)}
            fullWidth
          />
          <TextField
            label="Task ID (ไม่บังคับ)"
            value={taskId}
            onChange={(e) => setTaskId(e.target.value)}
            fullWidth
          />
          {error && <div style={{ color: 'red' }}>{error}</div>}
        </Stack>
      </DialogContent>
      <DialogActions>
        <Button onClick={handleClose} disabled={submitting}>
          Cancel
        </Button>
        <Button onClick={handleSubmit} variant="contained" disabled={submitting}>
          Dispatch
        </Button>
      </DialogActions>
    </Dialog>
  );
});

export default DispatchTaskForm;
