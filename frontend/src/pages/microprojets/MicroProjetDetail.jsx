import React, { useState } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import {
  Box, Card, CardContent, Typography, Button, Chip, Grid,
  Divider, Alert, CircularProgress, Stack, IconButton, Tooltip,
  Dialog, DialogTitle, DialogContent, DialogActions, Avatar, List,
  ListItem, ListItemAvatar, ListItemText,
} from '@mui/material';
import {
  ArrowBackOutlined, EditOutlined, DeleteOutlined,
  PeopleOutlined, AttachMoneyOutlined, GroupAddOutlined,
  ExitToAppOutlined,
} from '@mui/icons-material';
import { microprojetsAPI } from '../../api/microprojets';
import { useAuth }         from '../../contexts/AuthContext';
import StatusChip from '../../components/StatusChip';
import dayjs from 'dayjs';

export default function MicroProjetDetail() {
  const { id } = useParams();
  const navigate = useNavigate();
  const qc = useQueryClient();
  const { user, isSuperadmin } = useAuth();

  const [deleteOpen, setDeleteOpen] = useState(false);
  const [actionMsg,  setActionMsg]  = useState('');
  const [actionErr,  setActionErr]  = useState('');

  const { data, isLoading } = useQuery({
    queryKey: ['microprojet', id],
    queryFn:  () => microprojetsAPI.getById(id),
  });

  const projet = data?.data;
  const isOwner       = projet?.proprietaireId === user?.id;
  const isParticipant = projet?.participants?.includes(user?.id);

  const rejoindreMutation = useMutation({
    mutationFn: () => microprojetsAPI.rejoindre(id),
    onSuccess:  () => { setActionMsg('Vous avez rejoint le projet !'); qc.invalidateQueries(['microprojet', id]); },
    onError:    (e) => setActionErr(e.response?.data?.message || 'Erreur'),
  });

  const quitterMutation = useMutation({
    mutationFn: () => microprojetsAPI.quitter(id),
    onSuccess:  () => { setActionMsg('Vous avez quitté le projet'); qc.invalidateQueries(['microprojet', id]); },
    onError:    (e) => setActionErr(e.response?.data?.message || 'Erreur'),
  });

  const deleteMutation = useMutation({
    mutationFn: () => microprojetsAPI.delete(id),
    onSuccess:  () => { qc.invalidateQueries(['microprojets']); navigate('/microprojets'); },
  });

  if (isLoading) return <Box sx={{ display: 'flex', justifyContent: 'center', mt: 10 }}><CircularProgress /></Box>;
  if (!projet)   return <Alert severity="error">Projet introuvable</Alert>;

  return (
    <Box>
      <Button startIcon={<ArrowBackOutlined />} onClick={() => navigate('/microprojets')} sx={{ mb: 2 }}>
        Retour aux projets
      </Button>

      {actionMsg && <Alert severity="success" sx={{ mb: 2 }} onClose={() => setActionMsg('')}>{actionMsg}</Alert>}
      {actionErr && <Alert severity="error"   sx={{ mb: 2 }} onClose={() => setActionErr('')}>{actionErr}</Alert>}

      <Grid container spacing={3}>
        {/* Main */}
        <Grid item xs={12} md={8}>
          <Card>
            <CardContent sx={{ p: 3 }}>
              <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', mb: 2 }}>
                <Box>
                  <Typography variant="h5" fontWeight={700}>{projet.titre}</Typography>
                  <Chip
                    label={`${projet.domaineId?.icone || '📁'} ${projet.domaineId?.nom || 'Domaine'}`}
                    size="small" variant="outlined" sx={{ mt: 0.5 }}
                  />
                </Box>
                <Box sx={{ display: 'flex', gap: 1, alignItems: 'center' }}>
                  <StatusChip status={projet.statut} />
                  {(isOwner || isSuperadmin) && (
                    <>
                      <Tooltip title="Modifier">
                        <IconButton size="small" onClick={() => navigate(`/microprojets/${id}/edit`)}><EditOutlined fontSize="small" /></IconButton>
                      </Tooltip>
                      <Tooltip title="Supprimer">
                        <IconButton size="small" color="error" onClick={() => setDeleteOpen(true)}><DeleteOutlined fontSize="small" /></IconButton>
                      </Tooltip>
                    </>
                  )}
                </Box>
              </Box>

              <Stack direction="row" spacing={1} flexWrap="wrap" sx={{ mb: 3 }}>
                <Chip label={`${projet.participants?.length || 0} participant(s)`} icon={<PeopleOutlined />} size="small" variant="outlined" />
                {projet.budget && <Chip label={`${projet.budget.toLocaleString()} €`} icon={<AttachMoneyOutlined />} size="small" variant="outlined" />}
                <Chip label={`Créé le ${dayjs(projet.createdAt).format('DD/MM/YYYY')}`} size="small" variant="outlined" />
              </Stack>

              <Divider sx={{ mb: 2 }} />
              <Typography variant="h6" fontWeight={600} gutterBottom>Description</Typography>
              <Typography variant="body2" color="text.secondary" sx={{ whiteSpace: 'pre-wrap', lineHeight: 1.8 }}>
                {projet.description || 'Aucune description fournie.'}
              </Typography>

              {projet.competencesRequises?.length > 0 && (
                <Box mt={3}>
                  <Typography variant="h6" fontWeight={600} gutterBottom>Compétences recherchées</Typography>
                  <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 1 }}>
                    {projet.competencesRequises.map(c => (
                      <Chip key={c} label={c} color="primary" variant="outlined" size="small" />
                    ))}
                  </Box>
                </Box>
              )}
            </CardContent>
          </Card>

          {/* Participants list */}
          {projet.participants?.length > 0 && (
            <Card sx={{ mt: 2 }}>
              <CardContent>
                <Typography variant="h6" fontWeight={600} gutterBottom>
                  <PeopleOutlined sx={{ verticalAlign: 'middle', mr: 1 }} />
                  Participants ({projet.participants.length})
                </Typography>
                <List dense>
                  {projet.participants.map((pId, i) => (
                    <ListItem key={pId} disablePadding>
                      <ListItemAvatar>
                        <Avatar sx={{ width: 32, height: 32, bgcolor: 'primary.light', fontSize: 13 }}>
                          {i + 1}
                        </Avatar>
                      </ListItemAvatar>
                      <ListItemText
                        primary={pId === user?.id ? 'Vous' : `Participant ${i + 1}`}
                        secondary={pId}
                      />
                      {pId === projet.proprietaireId && (
                        <Chip label="Propriétaire" color="primary" size="small" />
                      )}
                    </ListItem>
                  ))}
                </List>
              </CardContent>
            </Card>
          )}
        </Grid>

        {/* Sidebar */}
        <Grid item xs={12} md={4}>
          <Stack spacing={2}>
            {/* Join/Leave */}
            <Card>
              <CardContent>
                <Typography variant="h6" fontWeight={600} gutterBottom>Participation</Typography>
                {isOwner ? (
                  <Alert severity="info">Vous êtes le propriétaire de ce projet</Alert>
                ) : isParticipant ? (
                  <>
                    <Alert severity="success" sx={{ mb: 2 }}>Vous participez à ce projet</Alert>
                    <Button
                      fullWidth variant="outlined" color="error"
                      startIcon={<ExitToAppOutlined />}
                      onClick={() => quitterMutation.mutate()}
                      disabled={quitterMutation.isPending}
                    >
                      Quitter le projet
                    </Button>
                  </>
                ) : (
                  <>
                    <Typography variant="body2" color="text.secondary" mb={2}>
                      Rejoignez ce projet pour collaborer avec l'équipe.
                    </Typography>
                    <Button
                      fullWidth variant="contained"
                      startIcon={<GroupAddOutlined />}
                      onClick={() => rejoindreMutation.mutate()}
                      disabled={rejoindreMutation.isPending || projet.statut !== 'ouvert'}
                    >
                      {rejoindreMutation.isPending ? 'Rejoindre...' : 'Rejoindre le projet'}
                    </Button>
                    {projet.statut !== 'ouvert' && (
                      <Typography variant="caption" color="text.secondary" display="block" mt={1}>
                        Ce projet n'accepte plus de participants.
                      </Typography>
                    )}
                  </>
                )}
              </CardContent>
            </Card>

            {/* Info */}
            <Card>
              <CardContent>
                <Typography variant="h6" fontWeight={600} gutterBottom>Informations</Typography>
                <Stack spacing={1.5}>
                  <Box sx={{ display: 'flex', justifyContent: 'space-between' }}>
                    <Typography variant="body2" color="text.secondary">Domaine</Typography>
                    <Typography variant="body2">{projet.domaineId?.nom || '—'}</Typography>
                  </Box>
                  <Box sx={{ display: 'flex', justifyContent: 'space-between' }}>
                    <Typography variant="body2" color="text.secondary">Statut</Typography>
                    <StatusChip status={projet.statut} />
                  </Box>
                  <Box sx={{ display: 'flex', justifyContent: 'space-between' }}>
                    <Typography variant="body2" color="text.secondary">Budget</Typography>
                    <Typography variant="body2">{projet.budget ? `${projet.budget.toLocaleString()} €` : 'Non précisé'}</Typography>
                  </Box>
                  <Box sx={{ display: 'flex', justifyContent: 'space-between' }}>
                    <Typography variant="body2" color="text.secondary">Participants</Typography>
                    <Typography variant="body2">{projet.participants?.length || 0}</Typography>
                  </Box>
                </Stack>
              </CardContent>
            </Card>
          </Stack>
        </Grid>
      </Grid>

      {/* Delete Dialog */}
      <Dialog open={deleteOpen} onClose={() => setDeleteOpen(false)}>
        <DialogTitle>Supprimer ce projet ?</DialogTitle>
        <DialogContent><Typography>Cette action est irréversible.</Typography></DialogContent>
        <DialogActions>
          <Button onClick={() => setDeleteOpen(false)}>Annuler</Button>
          <Button color="error" variant="contained" onClick={() => deleteMutation.mutate()} disabled={deleteMutation.isPending}>Supprimer</Button>
        </DialogActions>
      </Dialog>
    </Box>
  );
}
