import React from 'react';
import { Box, Typography, Button } from '@mui/material';

export default function PageHeader({ title, subtitle, action }) {
  return (
    <Box sx={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', mb: 3 }}>
      <Box>
        <Typography variant="h5" fontWeight={700}>{title}</Typography>
        {subtitle && <Typography variant="body2" color="text.secondary" mt={0.5}>{subtitle}</Typography>}
      </Box>
      {action && (
        <Button variant="contained" startIcon={action.icon} onClick={action.onClick} href={action.href}>
          {action.label}
        </Button>
      )}
    </Box>
  );
}
