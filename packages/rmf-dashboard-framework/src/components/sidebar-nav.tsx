import { Box, List, ListItemButton, ListItemIcon, ListItemText, Typography } from '@mui/material';
import React from 'react';

import { useUserProfile } from '../hooks';

export const SIDEBAR_WIDTH = 220;

export interface SidebarNavTab {
  name: string;
  route: string;
  icon?: React.ReactNode;
}

export interface SidebarNavProps {
  tabs: SidebarNavTab[];
  currentTabName: string;
  onNavigate: (route: string) => void;
  logoSrc: string;
}

/**
 * A vertical left-hand navigation rail, used as an alternative to the app
 * bar's horizontal tabs when `RmfDashboard`'s `navMode="sidebar"` is set.
 */
export function SidebarNav({
  tabs,
  currentTabName,
  onNavigate,
  logoSrc,
}: SidebarNavProps): JSX.Element {
  const profile = useUserProfile();

  return (
    <Box
      sx={{
        width: SIDEBAR_WIDTH,
        flexShrink: 0,
        height: '100vh',
        display: 'flex',
        flexDirection: 'column',
        borderRight: 1,
        borderColor: 'divider',
        bgcolor: 'background.paper',
      }}
    >
      <Box sx={{ p: 2 }}>
        <img src={logoSrc} alt="logo" style={{ maxWidth: '100%', height: 'auto' }} />
      </Box>
      <List sx={{ flex: 1, px: 1 }}>
        {tabs.map((tab) => {
          const selected = tab.name === currentTabName;
          return (
            <ListItemButton
              key={tab.name}
              selected={selected}
              onClick={() => onNavigate(tab.route)}
              sx={{
                borderRadius: 1,
                mb: 0.5,
                '&.Mui-selected': {
                  bgcolor: 'primary.main',
                  color: 'primary.contrastText',
                  '&:hover': { bgcolor: 'primary.main' },
                  '& .MuiListItemIcon-root': { color: 'inherit' },
                },
              }}
            >
              {tab.icon && <ListItemIcon sx={{ minWidth: 36 }}>{tab.icon}</ListItemIcon>}
              <ListItemText primary={tab.name} />
            </ListItemButton>
          );
        })}
      </List>
      <Box
        sx={{
          p: 2,
          borderTop: 1,
          borderColor: 'divider',
          display: 'flex',
          alignItems: 'center',
          gap: 1,
        }}
      >
        <Box sx={{ width: 8, height: 8, borderRadius: '50%', bgcolor: 'success.main' }} />
        <Box>
          <Typography variant="body2" fontWeight="bold" noWrap>
            {profile.user.username}
          </Typography>
          <Typography variant="caption" color="text.secondary">
            Online
          </Typography>
        </Box>
      </Box>
    </Box>
  );
}

export default SidebarNav;
