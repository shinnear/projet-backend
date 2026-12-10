import React from 'react';
import { Chip } from '@mui/material';

const CONFIG = {
  // Candidature statuts
  envoyée:   { color: 'info',    label: 'Envoyée' },
  vue:       { color: 'warning', label: 'Vue' },
  acceptée:  { color: 'success', label: 'Acceptée' },
  rejetée:   { color: 'error',   label: 'Rejetée' },
  // Offre statuts
  active:    { color: 'success', label: 'Active' },
  fermée:    { color: 'default', label: 'Fermée' },
  // Formation statuts
  archivée:  { color: 'default', label: 'Archivée' },
  // MicroProjet statuts
  ouvert:    { color: 'success', label: 'Ouvert' },
  en_cours:  { color: 'warning', label: 'En cours' },
  terminé:   { color: 'default', label: 'Terminé' },
};

export default function StatusChip({ status, size = 'small' }) {
  const cfg = CONFIG[status] || { color: 'default', label: status };
  return <Chip label={cfg.label} color={cfg.color} size={size} />;
}
