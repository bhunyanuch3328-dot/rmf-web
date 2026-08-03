import { ChangeHistory as RobotIcon } from '@mui/icons-material';
import { Box, Paper, Typography } from '@mui/material';
import React from 'react';

export interface MapLegendProps {
  emptyPathColor: string;
  activePathColor: string;
  errorPathColor: string;
  nodeColor: string;
  robotColor: string;
}

function LineSwatch({ color }: { color: string }) {
  return <Box sx={{ width: 20, height: 3, bgcolor: color, borderRadius: 1, flexShrink: 0 }} />;
}

function CircleSwatch({ color }: { color: string }) {
  return (
    <Box
      sx={{
        width: 12,
        height: 12,
        borderRadius: '50%',
        bgcolor: color,
        flexShrink: 0,
      }}
    />
  );
}

interface LegendRowProps {
  swatch: React.ReactNode;
  label: string;
}

function LegendRow({ swatch, label }: LegendRowProps) {
  return (
    <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
      <Box sx={{ width: 20, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
        {swatch}
      </Box>
      <Typography variant="caption">{label}</Typography>
    </Box>
  );
}

/**
 * A static legend describing the colors/shapes currently used on the map.
 * Only lists states this app actually renders — e.g. no "Obstacle" entry,
 * since that isn't implemented yet (pending real building-map obstacle
 * data). There's also no "Config Path (Resolved)" entry — RMF only exposes
 * a binary "this trajectory currently conflicts with another" signal, no
 * separate "was in conflict, now resolved" state to render differently, so
 * only the error case is shown. Add entries here if/when those land.
 */
export function MapLegend({
  emptyPathColor,
  activePathColor,
  errorPathColor,
  nodeColor,
  robotColor,
}: MapLegendProps): JSX.Element {
  return (
    <Paper
      variant="outlined"
      sx={{
        position: 'absolute',
        top: '60px',
        left: '90px',
        zIndex: 1,
        p: 1.5,
        display: 'flex',
        flexDirection: 'column',
        gap: 0.75,
      }}
    >
      <LegendRow swatch={<LineSwatch color={emptyPathColor} />} label="Empty Path" />
      <LegendRow swatch={<LineSwatch color={activePathColor} />} label="Active Path" />
      <LegendRow swatch={<LineSwatch color={errorPathColor} />} label="Config Path (Error)" />
      <LegendRow swatch={<CircleSwatch color={nodeColor} />} label="Node" />
      <LegendRow swatch={<RobotIcon sx={{ fontSize: 14, color: robotColor }} />} label="Robot" />
    </Paper>
  );
}

export default MapLegend;
