import React from 'react';
import { Box, Typography, Button } from '@mui/material';
import { InboxOutlined } from '@mui/icons-material';

export default function EmptyState({ title = 'Aucun résultat', subtitle, action }) {
  return (
    <Box sx={{ textAlign: 'center', py: 8 }}>
      <InboxOutlined sx={{ fontSize: 64, color: 'text.disabled', mb: 2 }} />
      <Typography variant="h6" color="text.secondary">{title}</Typography>
      {subtitle && <Typography variant="body2" color="text.disabled" mt={1}>{subtitle}</Typography>}
      {action && (
        <Button variant="contained" sx={{ mt: 3 }} onClick={action.onClick} href={action.href}>
          {action.label}
        </Button>
      )}
    </Box>
  );
}
