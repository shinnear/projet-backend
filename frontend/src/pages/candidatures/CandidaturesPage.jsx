import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import {
  Box, Card, CardContent, Typography, Button, Chip, Grid,
  Divider, Alert, Dialog, DialogTitle, DialogContent, DialogActions,
  TextField, MenuItem, Stack, CircularProgress, IconButton, Tooltip,
} from '@mui/material';
import {
  SendOutlined, DeleteOutlined, WorkOutlined,
  CalendarTodayOutlined, DescriptionOutlined,
} from '@mui/icons-material';
import { candidaturesAPI } from '../../api/candidatures';
import { useAuth } from '../../contexts/AuthContext';
import PageHeader  from '../../components/PageHeader';
import EmptyState  from '../../components/EmptyState';
import StatusChip  from '../../components/StatusChip';
import dayjs from 'dayjs';

const STATUT_STEPS = ['envoyée', 'vue', 'acceptée', 'rejetée'];
const STATUT_INDEX = { envoyée: 0, vue: 1, acceptée: 2, rejetée: 2 };

function CandidatureProgress({ statut }) {
  const idx = STATUT_INDEX[statut] ?? 0;
  const isRejected = statut === 'rejetée';
  return (
    <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.5, mt: 1 }}>
      {['envoyée', 'vue', isRejected ? 'rejetée' : 'acceptée'].map((step, i) => (
        <React.Fragment key={step}>
          <Box sx={{
            px: 1.5, py: 0.5, borderRadius: 2, fontSize: 11, fontWeight: 600,
            bgcolor: i <= idx ? (isRejected && i === 2 ? 'error.main' : 'primary.main') : 'grey.200',
            color:   i <= idx ? 'white' : 'text.secondary',
          }}>
            {step}
          </Box>
          {i < 2 && <Box sx={{ flex: 1, height: 2, bgcolor: i < idx ? 'primary.main' : 'grey.200', borderRadius: 1 }} />}
        </React.Fragment>
      ))}
    </Box>
  );
}

export default function CandidaturesPage() {
  const { user } = useAuth();
  const navigate  = useNavigate();
  const qc = useQueryClient();

  const [deleteId,  setDeleteId]  = useState(null);
  const [filterStat,setFilterStat]= useState('');
  const [msg, setMsg] = useState('');
  const [err, setErr] = useState('');

  const { data, isLoading } = useQuery({
    queryKey: ['candidatures', user?.id],
    queryFn:  () => candidaturesAPI.getByCandidat(user?.id),
    enabled:  !!user?.id,
  });

  const all = data?.data?.candidatures || [];
  const candidatures = filterStat ? all.filter(c => c.statut === filterStat) : all;

  const retirerMutation = useMutation({
    mutationFn: (id) => candidaturesAPI.retirer(id),
    onSuccess: () => { setMsg('Candidature retirée'); setDeleteId(null); qc.invalidateQueries(['candidatures', user?.id]); },
    onError:   (e) => setErr(e.response?.data?.message || 'Erreur'),
  });

  if (isLoading) return <Box sx={{ display: 'flex', justifyContent: 'center', mt: 10 }}><CircularProgress /></Box>;

  const stats = {
    total:    all.length,
    envoyée:  all.filter(c => c.statut === 'envoyée').length,
    vue:      all.filter(c => c.statut === 'vue').length,
    acceptée: all.filter(c => c.statut === 'acceptée').length,
    rejetée:  all.filter(c => c.statut === 'rejetée').length,
  };

  return (
    <Box>
      <PageHeader title="Mes candidatures" subtitle={`${stats.total} candidature(s) au total`} />

      {msg && <Alert severity="success" sx={{ mb: 2 }} onClose={() => setMsg('')}>{msg}</Alert>}
      {err && <Alert severity="error"   sx={{ mb: 2 }} onClose={() => setErr('')}>{err}</Alert>}

      {/* Summary chips */}
      <Box sx={{ display: 'flex', gap: 1, flexWrap: 'wrap', mb: 3 }}>
        {[
          { label: `Toutes (${stats.total})`,        value: '' },
          { label: `Envoyées (${stats.envoyée})`,    value: 'envoyée' },
          { label: `Vues (${stats.vue})`,            value: 'vue' },
          { label: `Acceptées (${stats.acceptée})`,  value: 'acceptée' },
          { label: `Rejetées (${stats.rejetée})`,    value: 'rejetée' },
        ].map(s => (
          <Chip
            key={s.value} label={s.label}
            onClick={() => setFilterStat(s.value)}
            color={filterStat === s.value ? 'primary' : 'default'}
            variant={filterStat === s.value ? 'filled' : 'outlined'}
            clickable
          />
        ))}
      </Box>

      {candidatures.length === 0 ? (
        <EmptyState
          title="Aucune candidature"
          subtitle={filterStat ? 'Aucune candidature avec ce statut' : 'Parcourez les offres pour postuler'}
          action={!filterStat ? { label: 'Voir les offres', href: '/offres' } : null}
        />
      ) : (
        <Stack spacing={2}>
          {candidatures.map((c) => (
            <Card key={c._id} sx={{ '&:hover': { boxShadow: 3 }, transition: 'box-shadow 0.2s' }}>
              <CardContent>
                <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
                  <Box sx={{ flex: 1 }}>
                    <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, mb: 0.5 }}>
                      <WorkOutlined fontSize="small" color="primary" />
                      <Typography variant="h6" fontWeight={600} sx={{ fontSize: 15 }}>
                        Offre #{c.offreId.slice(-8)}
                      </Typography>
                      <StatusChip status={c.statut} />
                    </Box>

                    <Box sx={{ display: 'flex', gap: 2, mb: 1 }}>
                      <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.5 }}>
                        <CalendarTodayOutlined sx={{ fontSize: 13, color: 'text.secondary' }} />
                        <Typography variant="caption" color="text.secondary">
                          Postulé le {dayjs(c.datePostulation).format('DD/MM/YYYY')}
                        </Typography>
                      </Box>
                      {c.cvId?.titre && (
                        <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.5 }}>
                          <DescriptionOutlined sx={{ fontSize: 13, color: 'text.secondary' }} />
                          <Typography variant="caption" color="text.secondary">{c.cvId.titre}</Typography>
                        </Box>
                      )}
                    </Box>

                    {c.lettreMotivation && (
                      <Typography variant="body2" color="text.secondary" sx={{ display: '-webkit-box', WebkitLineClamp: 2, WebkitBoxOrient: 'vertical', overflow: 'hidden', mt: 1 }}>
                        "{c.lettreMotivation}"
                      </Typography>
                    )}

                    <CandidatureProgress statut={c.statut} />
                  </Box>

                  <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1, ml: 2 }}>
                    <Button size="small" variant="outlined" onClick={() => navigate(`/offres/${c.offreId}`)}>
                      Voir l'offre
                    </Button>
                    {c.statut === 'envoyée' && (
                      <Tooltip title="Retirer la candidature">
                        <IconButton size="small" color="error" onClick={() => setDeleteId(c._id)}>
                          <DeleteOutlined fontSize="small" />
                        </IconButton>
                      </Tooltip>
                    )}
                  </Box>
                </Box>
              </CardContent>
            </Card>
          ))}
        </Stack>
      )}

      {/* Withdraw confirm */}
      <Dialog open={!!deleteId} onClose={() => setDeleteId(null)}>
        <DialogTitle>Retirer cette candidature ?</DialogTitle>
        <DialogContent><Typography>Vous ne pourrez pas repostuler à cette offre après le retrait.</Typography></DialogContent>
        <DialogActions>
          <Button onClick={() => setDeleteId(null)}>Annuler</Button>
          <Button color="error" variant="contained" onClick={() => retirerMutation.mutate(deleteId)} disabled={retirerMutation.isPending}>
            Retirer
          </Button>
        </DialogActions>
      </Dialog>
    </Box>
  );
}
