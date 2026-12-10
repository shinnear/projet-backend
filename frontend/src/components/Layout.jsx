import React, { useState } from 'react';
import { useNavigate, useLocation, Link } from 'react-router-dom';
import {
  Box, Drawer, AppBar, Toolbar, Typography, IconButton,
  List, ListItem, ListItemButton, ListItemIcon, ListItemText,
  Avatar, Menu, MenuItem, Divider, Chip, Tooltip, useMediaQuery, useTheme,
} from '@mui/material';
import {
  Menu as MenuIcon, WorkOutline, DashboardOutlined,
  BusinessCenterOutlined, SchoolOutlined, RocketLaunchOutlined,
  DescriptionOutlined, AssignmentOutlined, PersonOutlined,
  AdminPanelSettingsOutlined, LogoutOutlined, ChevronLeft,
} from '@mui/icons-material';
import { useAuth } from '../contexts/AuthContext';

const DRAWER_WIDTH = 240;

const ROLE_COLOR = {
  candidat:   'primary',
  recruteur:  'secondary',
  formateur:  'success',
  superadmin: 'error',
};

const ROLE_LABEL = {
  candidat:   'Candidat',
  recruteur:  'Recruteur',
  formateur:  'Formateur',
  superadmin: 'Superadmin',
};

function useNavItems() {
  const { role } = useAuth();

  // Superadmin only sees backoffice — no access to regular user pages
  if (role === 'superadmin') {
    return [
      { label: 'Backoffice',       icon: <AdminPanelSettingsOutlined />, path: '/backoffice' },
      { label: 'Utilisateurs',     icon: <AssignmentOutlined />,         path: '/backoffice/users' },
    ];
  }

  const all = [
    { label: 'Tableau de bord',      icon: <DashboardOutlined />,         path: '/',                       roles: ['candidat','recruteur','formateur'] },
    { label: 'Offres emploi',         icon: <BusinessCenterOutlined />,    path: '/offres',                 roles: ['candidat','recruteur','formateur'] },
    { label: 'Formations',            icon: <SchoolOutlined />,            path: '/formations',             roles: ['candidat','recruteur','formateur'] },
    { label: 'MicroProjets',          icon: <RocketLaunchOutlined />,      path: '/microprojets',           roles: ['candidat','recruteur','formateur'] },
    { label: 'Mon CV',                icon: <DescriptionOutlined />,       path: '/cv',                     roles: ['candidat'] },
    { label: 'Mes candidatures',      icon: <AssignmentOutlined />,        path: '/candidatures',           roles: ['candidat'] },
    { label: 'Candidatures reçues',   icon: <AssignmentOutlined />,        path: '/recruteur/candidatures', roles: ['recruteur'] },
  ];
  return all.filter(item => item.roles.includes(role));
}

export default function Layout({ children }) {
  const { user, role, logout } = useAuth();
  const navigate  = useNavigate();
  const location  = useLocation();
  const theme     = useTheme();
  const isMobile  = useMediaQuery(theme.breakpoints.down('md'));
  const navItems  = useNavItems();

  const [drawerOpen, setDrawerOpen] = useState(!isMobile);
  const [anchorEl,   setAnchorEl]   = useState(null);

  const handleLogout = () => {
    logout();
    navigate('/login');
  };

  const drawer = (
    <Box sx={{ height: '100%', display: 'flex', flexDirection: 'column' }}>
      {/* Logo */}
      <Toolbar sx={{ px: 2, justifyContent: 'space-between' }}>
        <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
          <WorkOutline color="primary" />
          <Typography variant="h6" fontWeight={700} color="primary">GreenJob</Typography>
        </Box>
        {isMobile && (
          <IconButton onClick={() => setDrawerOpen(false)}>
            <ChevronLeft />
          </IconButton>
        )}
      </Toolbar>
      <Divider />

      {/* Nav items */}
      <List sx={{ flex: 1, px: 1, pt: 1 }}>
        {navItems.map((item) => {
          const active = location.pathname === item.path || (item.path !== '/' && location.pathname.startsWith(item.path));
          return (
            <ListItem key={item.path} disablePadding sx={{ mb: 0.5 }}>
              <ListItemButton
                component={Link} to={item.path}
                onClick={() => isMobile && setDrawerOpen(false)}
                selected={active}
                sx={{
                  borderRadius: 2,
                  '&.Mui-selected': { bgcolor: 'primary.main', color: 'white', '& .MuiListItemIcon-root': { color: 'white' } },
                  '&.Mui-selected:hover': { bgcolor: 'primary.dark' },
                }}
              >
                <ListItemIcon sx={{ minWidth: 36 }}>{item.icon}</ListItemIcon>
                <ListItemText primary={item.label} primaryTypographyProps={{ fontSize: 14, fontWeight: active ? 600 : 400 }} />
              </ListItemButton>
            </ListItem>
          );
        })}
      </List>

      {/* User info at bottom */}
      <Divider />
      <Box sx={{ p: 2 }}>
        <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.5 }}>
          <Avatar sx={{ width: 36, height: 36, bgcolor: 'primary.main', fontSize: 14 }}>
            {user?.prenom?.[0]}{user?.nom?.[0]}
          </Avatar>
          <Box sx={{ flex: 1, minWidth: 0 }}>
            <Typography variant="body2" fontWeight={600} noWrap>
              {user?.prenom} {user?.nom}
            </Typography>
            <Chip label={ROLE_LABEL[role]} color={ROLE_COLOR[role]} size="small" sx={{ height: 18, fontSize: 11 }} />
          </Box>
        </Box>
      </Box>
    </Box>
  );

  return (
    <Box sx={{ display: 'flex', minHeight: '100vh' }}>
      {/* AppBar */}
      <AppBar position="fixed" elevation={0} sx={{ zIndex: theme.zIndex.drawer + 1, bgcolor: 'white', borderBottom: '1px solid #e0e0e0' }}>
        <Toolbar>
          <IconButton edge="start" onClick={() => setDrawerOpen(o => !o)} sx={{ mr: 1, color: 'text.primary' }}>
            <MenuIcon />
          </IconButton>
          <Typography variant="h6" fontWeight={600} color="text.primary" sx={{ flex: 1 }}>
            GreenJob
          </Typography>
          <Tooltip title="Mon profil">
            <IconButton onClick={(e) => setAnchorEl(e.currentTarget)}>
              <Avatar sx={{ width: 32, height: 32, bgcolor: 'primary.main', fontSize: 13 }}>
                {user?.prenom?.[0]}{user?.nom?.[0]}
              </Avatar>
            </IconButton>
          </Tooltip>
          <Menu anchorEl={anchorEl} open={Boolean(anchorEl)} onClose={() => setAnchorEl(null)}>
            <MenuItem component={Link} to="/profil" onClick={() => setAnchorEl(null)}>
              <ListItemIcon><PersonOutlined fontSize="small" /></ListItemIcon>
              Mon profil
            </MenuItem>
            <Divider />
            <MenuItem onClick={handleLogout} sx={{ color: 'error.main' }}>
              <ListItemIcon><LogoutOutlined fontSize="small" color="error" /></ListItemIcon>
              Se déconnecter
            </MenuItem>
          </Menu>
        </Toolbar>
      </AppBar>

      {/* Sidebar */}
      <Drawer
        variant={isMobile ? 'temporary' : 'persistent'}
        open={drawerOpen}
        onClose={() => setDrawerOpen(false)}
        sx={{
          width: DRAWER_WIDTH,
          flexShrink: 0,
          '& .MuiDrawer-paper': { width: DRAWER_WIDTH, boxSizing: 'border-box', borderRight: '1px solid #e0e0e0' },
        }}
      >
        {drawer}
      </Drawer>

      {/* Main content */}
      <Box
        component="main"
        sx={{
          flex: 1,
          p: 3,
          mt: 8,
          ml: !isMobile && drawerOpen ? `${DRAWER_WIDTH}px` : 0,
          transition: theme.transitions.create('margin', { easing: theme.transitions.easing.sharp, duration: 200 }),
          bgcolor: 'background.default',
          minHeight: '100vh',
        }}
      >
        {children}
      </Box>
    </Box>
  );
}
