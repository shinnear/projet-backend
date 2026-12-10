import React, { useState } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import {
  Box, Card, CardContent, Typography, Button, Chip, Grid,
  Divider, Alert, Dialog, DialogTitle, DialogContent, DialogActions,
  TextField, CircularProgress, IconButton, Tooltip, Stack,
} from '@mui/material';
import {
  LocationOnOutlined, AttachMoneyOutlined, CalendarTodayOutlined,
  WorkOutlined, EditOutlined, DeleteOutlined, TrendingUpOutlined,
  ArrowBackOutlined, SendOutlined,
} from '@mui/icons-material';
import { useForm } from 'react-hook-form';
import { offresAPI }      from '../../api/offres';
import { candidaturesAPI } from '../../api/candidatures';
import { useAuth }         from '../../contexts/AuthContext';
import StatusChip from '../../components/StatusChip';
import dayjs from 'dayjs';

export default function OffreDetail() {
  const { id } = useParams();
  const navigate = useNavigate();
  const qc = useQueryClient();
  const { user, isCandidat, isRecruteur, isSuperadmin } = useAuth();

  const [applyOpen,  setApplyOpen]  = useState(false);
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [applyError, setApplyError] = useState('');
  const [applyOk,    setApplyOk]    = useState(false);

  const { data, isLoading } = useQuery({ queryKey: ['offre', id], queryFn: () => offresAPI.getById(id) });
  const { data: cvsData }   = useQuery({ queryKey: ['cvs', user?.id], queryFn: () => candidaturesAPI.getCVsByUser(user?.id), enabled: isCandidat && !!user?.id });

  const offre = data?.data;
  const cvs   = cvsData?.data?.cvs || [];

  const { register, handleSubmit, reset, formState: { errors } } = useForm();

  const deleteMutation = useMutation({
    mutationFn: () => offresAPI.delete(id),
    onSuccess: () => { qc.invalidateQueries(['offres']); navigate('/offres'); },
  });

  const applyMutation = useMutation({
    mutationFn: (d) => candidaturesAPI.create(d),
    onSuccess: () => { setApplyOk(true); setApplyOpen(false); reset(); qc.invalidateQueries(['candidatures-dash']); },
    onError: (err) => setApplyError(err.response?.data?.message || 'Erreur'),
  });

  const onApply = (data) => {
    setApplyError('');
    applyMutation.mutate({ offreId: id, cvId: data.cvId, lettreMotivation: data.lettreMotivation });
  };

  if (isLoading) return <Box sx={{ display: 'flex', justifyContent: 'center', mt: 10 }}><CircularProgress /></Box>;
  if (!offre)    return <Alert severity="error">Offre introuvable</Alert>;

  const isOwner = offre.recruteurId === user?.id;

  return (
    <Box>
      <Button startIcon={<ArrowBackOutlined />} onClick={() => navigate('/offres')} sx={{ mb: 2 }}>
        Retour aux offres
      </Button>

      {applyOk && <Alert severity="success" sx={{ mb: 2 }} onClose={() => setApplyOk(false)}>Candidature envoyée avec succès !</Alert>}

      <Grid container spacing={3}>
        {/* Main */}
        <Grid item xs={12} md={8}>
          <Card>
            <CardContent sx={{ p: 3 }}>
              <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', mb: 2 }}>
                <Box>
                  <Typography variant="h5" fontWeight={700}>{offre.titre}</Typography>
                  <Typography color="text.secondary" variant="body2" mt={0.5}>{offre.domaine}</Typography>
                </Box>
                <Box sx={{ display: 'flex', gap: 1, alignItems: 'center' }}>
                  <StatusChip status={offre.statut} />
                  {(isOwner || isSuperadmin) && (
                    <>
                      <Tooltip title="Modifier">
                        <IconButton size="small" onClick={() => navigate(`/offres/${id}/edit`)}><EditOutlined fontSize="small" /></IconButton>
                      </Tooltip>
                      <Tooltip title="Supprimer">
                        <IconButton size="small" color="error" onClick={() => setDeleteOpen(true)}><DeleteOutlined fontSize="small" /></IconButton>
                      </Tooltip>
                    </>
                  )}
                </Box>
              </Box>

              <Stack direction="row" spacing={1} flexWrap="wrap" sx={{ mb: 3 }}>
                <Chip label={offre.typeContrat} icon={<WorkOutlined />} size="small" variant="outlined" />
                {offre.localisation && <Chip label={offre.localisation} icon={<LocationOnOutlined />} size="small" variant="outlined" />}
                {offre.salaire && <Chip label={`${offre.salaire.toLocaleString()} €/an`} icon={<AttachMoneyOutlined />} size="small" variant="outlined" />}
                {offre.dateLimite && <Chip label={`Limite: ${dayjs(offre.dateLimite).format('DD/MM/YYYY')}`} icon={<CalendarTodayOutlined />} size="small" variant="outlined" />}
              </Stack>

              <Divider sx={{ mb: 2 }} />
              <Typography variant="h6" fontWeight={600} gutterBottom>Description du poste</Typography>
              <Typography variant="body2" color="text.secondary" sx={{ whiteSpace: 'pre-wrap', lineHeight: 1.8 }}>
                {offre.description}
              </Typography>

              {offre.competencesRequises?.length > 0 && (
                <Box mt={3}>
                  <Typography variant="h6" fontWeight={600} gutterBottom>Compétences requises</Typography>
                  <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 1 }}>
                    {offre.competencesRequises.map(c => <Chip key={c} label={c} color="primary" variant="outlined" size="small" />)}
                  </Box>
                </Box>
              )}
            </CardContent>
          </Card>
        </Grid>

        {/* Sidebar */}
        <Grid item xs={12} md={4}>
          <Stack spacing={2}>
            {/* Apply button for candidat */}
            {isCandidat && offre.statut === 'active' && (
              <Card>
                <CardContent>
                  <Typography variant="h6" fontWeight={600} gutterBottom>Postuler</Typography>
                  <Typography variant="body2" color="text.secondary" mb={2}>
                    Envoyez votre candidature avec votre CV et une lettre de motivation.
                  </Typography>
                  <Button fullWidth variant="contained" startIcon={<SendOutlined />} onClick={() => setApplyOpen(true)}>
                    Postuler maintenant
                  </Button>
                </CardContent>
              </Card>
            )}

            {/* Recommandations for recruteur */}
            {(isOwner || isSuperadmin) && (
              <Card>
                <CardContent>
                  <Typography variant="h6" fontWeight={600} gutterBottom>Recommandations IA</Typography>
                  <Typography variant="body2" color="text.secondary" mb={2}>
                    Générez un classement de candidats basé sur leurs compétences.
                  </Typography>
                  <Button fullWidth variant="outlined" startIcon={<TrendingUpOutlined />} onClick={() => navigate(`/offres/${id}/recommandations`)}>
                    Voir les recommandations
                  </Button>
                </CardContent>
              </Card>
            )}

            {/* Info card */}
            <Card>
              <CardContent>
                <Typography variant="h6" fontWeight={600} gutterBottom>Informations</Typography>
                <Stack spacing={1}>
                  <Box sx={{ display: 'flex', justifyContent: 'space-between' }}>
                    <Typography variant="body2" color="text.secondary">Publié le</Typography>
                    <Typography variant="body2">{dayjs(offre.datePublication).format('DD/MM/YYYY')}</Typography>
                  </Box>
                  {offre.dateLimite && (
                    <Box sx={{ display: 'flex', justifyContent: 'space-between' }}>
                      <Typography variant="body2" color="text.secondary">Date limite</Typography>
                      <Typography variant="body2">{dayjs(offre.dateLimite).format('DD/MM/YYYY')}</Typography>
                    </Box>
                  )}
                  <Box sx={{ display: 'flex', justifyContent: 'space-between' }}>
                    <Typography variant="body2" color="text.secondary">Type contrat</Typography>
                    <Typography variant="body2">{offre.typeContrat}</Typography>
                  </Box>
                </Stack>
              </CardContent>
            </Card>
          </Stack>
        </Grid>
      </Grid>

      {/* Apply Dialog */}
      <Dialog open={applyOpen} onClose={() => setApplyOpen(false)} maxWidth="sm" fullWidth>
        <DialogTitle>Postuler à : {offre.titre}</DialogTitle>
        <DialogContent>
          {applyError && <Alert severity="error" sx={{ mb: 2 }}>{applyError}</Alert>}
          <Box component="form" id="apply-form" onSubmit={handleSubmit(onApply)}>
            <TextField
              fullWidth select label="Choisir un CV" margin="normal"
              {...register('cvId', { required: 'Veuillez choisir un CV' })}
              error={!!errors.cvId} helperText={errors.cvId?.message || (cvs.length === 0 ? 'Aucun CV — créez-en un dans "Mon CV"' : '')}
              disabled={cvs.length === 0}
            >
              {cvs.map(cv => <MenuItem key={cv._id} value={cv._id}>{cv.titre}</MenuItem>)}
            </TextField>
            <TextField
              fullWidth multiline rows={5} label="Lettre de motivation" margin="normal"
              placeholder="Présentez-vous et expliquez pourquoi vous êtes le/la candidat(e) idéal(e)..."
              {...register('lettreMotivation')}
            />
          </Box>
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setApplyOpen(false)}>Annuler</Button>
          <Button type="submit" form="apply-form" variant="contained" disabled={applyMutation.isPending || cvs.length === 0}>
            {applyMutation.isPending ? 'Envoi...' : 'Envoyer ma candidature'}
          </Button>
        </DialogActions>
      </Dialog>

      {/* Delete Dialog */}
      <Dialog open={deleteOpen} onClose={() => setDeleteOpen(false)}>
        <DialogTitle>Supprimer cette offre ?</DialogTitle>
        <DialogContent><Typography>Cette action est irréversible.</Typography></DialogContent>
        <DialogActions>
          <Button onClick={() => setDeleteOpen(false)}>Annuler</Button>
          <Button color="error" variant="contained" onClick={() => deleteMutation.mutate()} disabled={deleteMutation.isPending}>
            Supprimer
          </Button>
        </DialogActions>
      </Dialog>
    </Box>
  );
}
