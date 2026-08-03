import {
  Fullscreen as FullscreenIcon,
  Layers as LayersIcon,
  ZoomIn as ZoomInIcon,
  ZoomOut as ZoomOutIcon,
} from '@mui/icons-material';
import {
  Box,
  Checkbox,
  FormControl,
  FormControlLabel,
  FormGroup,
  IconButton,
  MenuItem,
  Paper,
  Popper,
  TextField,
} from '@mui/material';
import { Level } from 'api-client';
import React from 'react';
import { ChangeEvent } from 'react';

import { AppEvents } from '../app-events';

interface LayersControllerProps {
  disabledLayers: Record<string, boolean>;
  onChange: (event: ChangeEvent<HTMLInputElement>, value: string) => void;
  levels: Level[];
  currentLevel: Level;
  handleFullView: () => void;
  handleZoomIn: () => void;
  handleZoomOut: () => void;
}

export const LayersController = ({
  disabledLayers,
  onChange,
  levels,
  currentLevel,
  handleFullView,
  handleZoomIn,
  handleZoomOut,
}: LayersControllerProps) => {
  const [isHovered, setIsHovered] = React.useState(false);
  const layersButtonRef = React.useRef<HTMLButtonElement>(null);

  return (
    <Box
      sx={{
        position: 'absolute',
        top: '60px',
        left: '4px',
        width: 'auto',
        height: 'auto',
        zIndex: '1',
      }}
    >
      <FormControl>
        <TextField
          select
          id="level-select"
          label="Levels"
          variant="outlined"
          fullWidth
          margin="none"
          value={currentLevel.name}
          size="small"
          sx={{ width: '80px' }}
          onChange={(e: ChangeEvent<HTMLInputElement>) => onChange(e, e.target.value as string)}
        >
          {levels.map((level, i) => (
            <MenuItem key={i} value={level.name}>
              {level.name}
            </MenuItem>
          ))}
        </TextField>
      </FormControl>
      <div>
        <IconButton
          size="small"
          onClick={handleFullView}
          data-testid="full-view"
          sx={{ padding: 2 }}
        >
          <FullscreenIcon fontSize="large" />
        </IconButton>
      </div>
      <div>
        <IconButton size="small" onClick={handleZoomIn} data-testid="zoom-in" sx={{ padding: 2 }}>
          <ZoomInIcon fontSize="large" />
        </IconButton>
      </div>
      <div>
        <IconButton size="small" onClick={handleZoomOut} data-testid="zoom-out" sx={{ padding: 2 }}>
          <ZoomOutIcon fontSize="large" />
        </IconButton>
      </div>
      <div onMouseEnter={() => setIsHovered(true)} onMouseLeave={() => setIsHovered(false)}>
        <IconButton ref={layersButtonRef} size="small" data-testid="layers" sx={{ padding: 2 }}>
          <LayersIcon fontSize="large" />
        </IconButton>
        {/*
          Rendered via Popper (portals to document.body) rather than a plain in-flow
          div, so the checklist isn't clipped by the Map window's own `overflow: auto`
          — a real bug that got worse as the list of layers grew (later checkboxes,
          e.g. "Robots & alerts panel", were rendered but invisible/unclickable).
        */}
        <Popper
          open={isHovered}
          anchorEl={layersButtonRef.current}
          placement="right-start"
          sx={{ zIndex: (theme) => theme.zIndex.tooltip }}
        >
          <Paper
            variant="outlined"
            onMouseEnter={() => setIsHovered(true)}
            onMouseLeave={() => setIsHovered(false)}
            sx={{ p: 0.5 }}
          >
            {Object.keys(disabledLayers).map((layerName) => (
              <FormGroup key={layerName}>
                <FormControlLabel
                  control={
                    <Checkbox
                      sx={{ padding: 1.5 }}
                      size="small"
                      checked={!disabledLayers[layerName]}
                      onChange={() => {
                        const updatedLayers = { ...disabledLayers };
                        updatedLayers[layerName] = !updatedLayers[layerName];
                        AppEvents.disabledLayers.next(updatedLayers);
                      }}
                    />
                  }
                  label={layerName}
                  sx={{ margin: '0', whiteSpace: 'nowrap' }}
                />
              </FormGroup>
            ))}
          </Paper>
        </Popper>
      </div>
    </Box>
  );
};
