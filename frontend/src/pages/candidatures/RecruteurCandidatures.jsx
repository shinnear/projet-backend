import React, { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import {
  Box, Card, CardContent, Typography, Button, Chip, Stack,
  Alert, MenuItem, TextField, Divider, Avatar, CircularProgress,
  Select, FormControl, InputLabel,
} from '@mui/material';
import {
  WorkOutlined, CalendarTodayOutlined, DescriptionOutlined,
} from '@mui/icons-material';
import { candidaturesAPI } from '../../api/candidatures';
import { offresAPI }        from '../../api/offres';
import { useAuth }          from '../../contexts/AuthContext';
import PageHeader  from '../../components/PageHeader';
import EmptyState  from '../../components/EmptyState';
import StatusChip  from '../../components/StatusChip';
import dayjs from 'dayjs';

const STATUTS_RECRUTEUR = ['vue', 'acceptée', 'rejetée'];

export default function RecruteurCandidatures() {
  const { user } = useAuth();
  const qc = useQueryClient();

  const [selectedOffre, setSelectedOffre] = useState('');
  const [filterStat,    setFilterStat]    = useState('');
  const [msg, setMsg] = useState('');
  const [err, setErr] = useState('');

  // Load recruteur's own offres
  const { data: offresData } = useQuery({
    queryKey: ['mes-offres', user?.id],
    queryFn:  () => offresAPI.getAll({ recruteurId: user?.id, limit: 100 }),
    enabled:  !!user?.id,
  });
  const mesOffres = offresData?.data?.offres || [];

  // Load candidatures for selected offre
  const { data, isLoading } = useQuery({
    queryKey: ['candidatures-offre', selectedOffre, filterStat],
    queryFn:  () => candidaturesAPI.getByOffre(selectedOffre, { statut: filterStat || undefined }),
    enabled:  !!selectedOffre,
  });
  const candidatures = data?.data?.candidatures || [];
  const total        = data?.data?.total        || 0;

  const updateMutation = useMutation({
    mutationFn: ({ id, statut }) => candidaturesAPI.updateStatut(id, statut),
    onSuccess: () => { setMsg('Statut mis à jour'); qc.invalidateQueries(['candidatures-offre', selectedOffre]); },
    onError:   (e) => setErr(e.response?.data?.message || 'Erreur'),
  });

  return (
    <Box>
      <PageHeader title="Candidatures reçues" subtitle="Gérez les candidatures pour vos offres" />

      {msg && <Alert severity="success" sx={{ mb: 2 }} onClose={() => setMsg('')}>{msg}</Alert>}
      {err && <Alert severity="error"   sx={{ mb: 2 }} onClose={() => setErr('')}>{err}</Alert>}

      {/* Select offre */}
      <Card sx={{ mb: 3 }}>
        <CardContent>
          <Box sx={{ display: 'flex', gap: 2, flexWrap: 'wrap', alignItems: 'center' }}>
            <FormControl sx={{ flex: 1, minWidth: 250 }} size="small">
              <InputLabel>Choisir une offre</InputLabel>
              <Select value={selectedOffre} label="Choisir une offre" onChange={(e) => setSelectedOffre(e.target.value)}>
                {mesOffres.map(o => (
                  <MenuItem key={o._id} value={o._id}>
                    {o.titre} <Chip label={o.statut} size="small" sx={{ ml: 1 }} />
                  </MenuItem>
                ))}
              </Select>
            </FormControl>
            {selectedOffre && (
              <FormControl sx={{ minWidth: 150 }} size="small">
                <InputLabel>Filtrer statut</InputLabel>
                <Select value={filterStat} label="Filtrer statut" onChange={(e) => setFilterStat(e.target.value)}>
                  <MenuItem value="">Tous</MenuItem>
                  {['envoyée', 'vue', 'acceptée', 'rejetée'].map(s => <MenuItem key={s} value={s}>{s}</MenuItem>)}
                </Select>
              </FormControl>
            )}
          </Box>
        </CardContent>
      </Card>

      {!selectedOffre ? (
        <EmptyState title="Sélectionnez une offre" subtitle="Choisissez une offre ci-dessus pour voir ses candidatures" />
      ) : isLoading ? (
        <Box sx={{ display: 'flex', justifyContent: 'center', mt: 4 }}><CircularProgress /></Box>
      ) : candidatures.length === 0 ? (
        <EmptyState title="Aucune candidature" subtitle="Aucune candidature reçue pour cette offre" />
      ) : (
        <>
          <Typography variant="subtitle2" color="text.secondary" mb={2}>{total} candidature(s)</Typography>
          <Stack spacing={2}>
            {candidatures.map((c) => (
              <Card key={c._id}>
                <CardContent>
                  <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 2 }}>
                    <Box sx={{ flex: 1 }}>
                      {/* Candidate info */}
                      <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.5, mb: 1.5 }}>
                        <Avatar sx={{ width: 36, height: 36, bgcolor: 'primary.main', fontSize: 14 }}>
                          {c.candidatId.slice(-2).toUpperCase()}
                        </Avatar>
                        <Box>
                          <Typography variant="body2" fontWeight={600}>Candidat #{c.candidatId.slice(-6)}</Typography>
                          <Typography variant="caption" color="text.secondary">
                            Postulé le {dayjs(c.datePostulation).format('DD/MM/YYYY')}
                          </Typography>
                        </Box>
                        <StatusChip status={c.statut} />
                      </Box>

                      {/* CV Info */}
                      {c.cvId && (
                        <Box sx={{ mb: 1.5, p: 1.5, bgcolor: 'grey.50', borderRadius: 1 }}>
                          <Typography variant="caption" fontWeight={600} color="text.secondary">
                            <DescriptionOutlined sx={{ fontSize: 12, mr: 0.5 }} />CV: {c.cvId.titre || 'CV sans titre'}
                          </Typography>
                          {c.cvId.competences?.length > 0 && (
                            <Box sx={{ display: 'flex', gap: 0.5, flexWrap: 'wrap', mt: 0.5 }}>
                              {c.cvId.competences.slice(0, 5).map(comp => (
                                <Chip key={comp} label={comp} size="small" sx={{ fontSize: 11 }} />
                              ))}
                            </Box>
                          )}
                        </Box>
                      )}

                      {/* Lettre */}
                      {c.lettreMotivation && (
                        <Box sx={{ mb: 1 }}>
                          <Typography variant="caption" fontWeight={600} color="text.secondary">LETTRE DE MOTIVATION</Typography>
                          <Typography variant="body2" color="text.secondary" sx={{ display: '-webkit-box', WebkitLineClamp: 3, WebkitBoxOrient: 'vertical', overflow: 'hidden', mt: 0.5, fontStyle: 'italic' }}>
                            "{c.lettreMotivation}"
                          </Typography>
                        </Box>
                      )}
                    </Box>

                    {/* Actions */}
                    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1, minWidth: 140 }}>
                      {STATUTS_RECRUTEUR.map(s => (
                        <Button
                          key={s} size="small"
                          variant={c.statut === s ? 'contained' : 'outlined'}
                          color={s === 'acceptée' ? 'success' : s === 'rejetée' ? 'error' : 'primary'}
                          onClick={() => updateMutation.mutate({ id: c._id, statut: s })}
                          disabled={updateMutation.isPending}
                        >
                          {s.charAt(0).toUpperCase() + s.slice(1)}
                        </Button>
                      ))}
                    </Box>
                  </Box>
                </CardContent>
              </Card>
            ))}
          </Stack>
        </>
      )}
    </Box>
  );
}
