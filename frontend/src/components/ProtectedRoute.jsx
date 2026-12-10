import React from 'react';
import { Navigate, useLocation } from 'react-router-dom';
import { useAuth } from '../contexts/AuthContext';
import { Box, Typography, Button } from '@mui/material';
import { LockOutlined } from '@mui/icons-material';

// Redirects to /login if not authenticated
// If roles provided, shows 403 if user doesn't have required role
export default function ProtectedRoute({ children, roles }) {
  const { isAuthenticated, role } = useAuth();
  const location = useLocation();

  if (!isAuthenticated) {
    return <Navigate to="/login" state={{ from: location }} replace />;
  }

  if (roles && !roles.includes(role)) {
    return (
      <Box sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', height: '60vh', gap: 2 }}>
        <LockOutlined sx={{ fontSize: 64, color: 'text.disabled' }} />
        <Typography variant="h5" fontWeight={700}>Accès refusé</Typography>
        <Typography color="text.secondary">Vous n'avez pas la permission d'accéder à cette page.</Typography>
        <Button variant="contained" href="/">Retour à l'accueil</Button>
      </Box>
    );
  }

  return children;
}
