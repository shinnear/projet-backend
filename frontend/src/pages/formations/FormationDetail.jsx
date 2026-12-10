import React, { useState } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import {
  Box, Card, CardContent, Typography, Button, Chip, Grid,
  Divider, Alert, List, ListItem, ListItemText, ListItemIcon,
  CircularProgress, Stack, IconButton, Tooltip, Dialog,
  DialogTitle, DialogContent, DialogActions,
} from '@mui/material';
import {
  ArrowBackOutlined, CheckCircleOutlined, PlayArrowOutlined,
  PeopleOutlined, TimerOutlined, EditOutlined, DeleteOutlined,
  SchoolOutlined, QuizOutlined,
} from '@mui/icons-material';
import { formationsAPI } from '../../api/formations';
import { useAuth }        from '../../contexts/AuthContext';
import StatusChip from '../../components/StatusChip';

const NIVEAU_COLOR = { débutant: 'success', intermédiaire: 'warning', avancé: 'error' };

export default function FormationDetail() {
  const { id } = useParams();
  const navigate = useNavigate();
  const qc = useQueryClient();
  const { user, isFormateur, isSuperadmin } = useAuth();
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [actionMsg,  setActionMsg]  = useState('');
  const [actionErr,  setActionErr]  = useState('');

  const { data, isLoading } = useQuery({ queryKey: ['formation', id], queryFn: () => formationsAPI.getById(id) });
  const { data: quizzData }  = useQuery({ queryKey: ['quizz', id],    queryFn: () => formationsAPI.getQuizz(id) });

  const formation = data?.data;
  const quizzes   = quizzData?.data?.quizzes || [];
  const isInscrit = formation?.inscrits?.includes(user?.id);
  const isOwner   = formation?.formateurId === user?.id;

  const inscrireMutation = useMutation({
    mutationFn: () => formationsAPI.inscrire(id),
    onSuccess: () => { setActionMsg('Inscription réussie !'); qc.invalidateQueries(['formation', id]); },
    onError:   (e) => setActionErr(e.response?.data?.message || 'Erreur'),
  });

  const desinscireMutation = useMutation({
    mutationFn: () => formationsAPI.desinscrire(id),
    onSuccess: () => { setActionMsg('Désinscription effectuée'); qc.invalidateQueries(['formation', id]); },
    onError:   (e) => setActionErr(e.response?.data?.message || 'Erreur'),
  });

  const deleteMutation = useMutation({
    mutationFn: () => formationsAPI.delete(id),
    onSuccess: () => { qc.invalidateQueries(['formations']); navigate('/formations'); },
  });

  if (isLoading) return <Box sx={{ display: 'flex', justifyContent: 'center', mt: 10 }}><CircularProgress /></Box>;
  if (!formation) return <Alert severity="error">Formation introuvable</Alert>;

  return (
    <Box>
      <Button startIcon={<ArrowBackOutlined />} onClick={() => navigate('/formations')} sx={{ mb: 2 }}>
        Retour aux formations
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
                  <Typography variant="h5" fontWeight={700}>{formation.titre}</Typography>
                  {formation.categorie && <Typography color="text.secondary" variant="body2" mt={0.5}>{formation.categorie}</Typography>}
                </Box>
                <Box sx={{ display: 'flex', gap: 1, alignItems: 'center' }}>
                  <StatusChip status={formation.statut} />
                  {(isOwner || isSuperadmin) && (
                    <>
                      <Tooltip title="Modifier">
                        <IconButton size="small" onClick={() => navigate(`/formations/${id}/edit`)}><EditOutlined fontSize="small" /></IconButton>
                      </Tooltip>
                      <Tooltip title="Supprimer">
                        <IconButton size="small" color="error" onClick={() => setDeleteOpen(true)}><DeleteOutlined fontSize="small" /></IconButton>
                      </Tooltip>
                    </>
                  )}
                </Box>
              </Box>

              <Stack direction="row" spacing={1} flexWrap="wrap" sx={{ mb: 3 }}>
                {formation.niveau && <Chip label={formation.niveau} color={NIVEAU_COLOR[formation.niveau] || 'default'} size="small" />}
                {formation.duree  && <Chip label={formation.duree} icon={<TimerOutlined />} size="small" variant="outlined" />}
                <Chip label={`${formation.inscrits?.length || 0} inscrits`} icon={<PeopleOutlined />} size="small" variant="outlined" />
              </Stack>

              <Divider sx={{ mb: 2 }} />
              <Typography variant="h6" fontWeight={600} gutterBottom>À propos de cette formation</Typography>
              <Typography variant="body2" color="text.secondary" sx={{ whiteSpace: 'pre-wrap', lineHeight: 1.8 }}>
                {formation.description}
              </Typography>

              {formation.contenu?.length > 0 && (
                <Box mt={3}>
                  <Typography variant="h6" fontWeight={600} gutterBottom>Programme</Typography>
                  <List dense>
                    {formation.contenu.map((item, i) => (
                      <ListItem key={i} disablePadding sx={{ py: 0.5 }}>
                        <ListItemIcon sx={{ minWidth: 32 }}>
                          <CheckCircleOutlined fontSize="small" color="success" />
                        </ListItemIcon>
                        <ListItemText primary={<Typography variant="body2">{item}</Typography>} />
                      </ListItem>
                    ))}
                  </List>
                </Box>
              )}
            </CardContent>
          </Card>

          {/* Quizz section */}
          {quizzes.length > 0 && (
            <Card sx={{ mt: 2 }}>
              <CardContent>
                <Typography variant="h6" fontWeight={600} gutterBottom>
                  <QuizOutlined sx={{ verticalAlign: 'middle', mr: 1 }} />
                  Quizz disponibles ({quizzes.length})
                </Typography>
                <List>
                  {quizzes.map((q, i) => (
                    <React.Fragment key={q._id}>
                      {i > 0 && <Divider />}
                      <ListItem
                        secondaryAction={
                          <Button
                            size="small" variant="contained" startIcon={<PlayArrowOutlined />}
                            onClick={() => navigate(`/formations/${id}/quizz/${q._id}`)}
                            disabled={!isInscrit}
                          >
                            Commencer
                          </Button>
                        }
                      >
                        <ListItemIcon><SchoolOutlined color="secondary" /></ListItemIcon>
                        <ListItemText
                          primary={q.titre}
                          secondary={`${q.questions?.length || 0} question(s)${q.dureeMax ? ` · ${q.dureeMax} min` : ''}`}
                        />
                      </ListItem>
                    </React.Fragment>
                  ))}
                </List>
                {!isInscrit && <Alert severity="info" sx={{ mt: 1 }}>Inscrivez-vous pour accéder aux quizz.</Alert>}
              </CardContent>
            </Card>
          )}

          {/* Formateur: create quizz */}
          {(isOwner || isSuperadmin) && (
            <Box mt={2}>
              <Button variant="outlined" startIcon={<QuizOutlined />} onClick={() => navigate(`/formations/${id}/quizz/new`)}>
                Ajouter un quizz
              </Button>
            </Box>
          )}
        </Grid>

        {/* Sidebar */}
        <Grid item xs={12} md={4}>
          <Card>
            <CardContent>
              <Typography variant="h6" fontWeight={600} gutterBottom>Inscription</Typography>
              {isInscrit ? (
                <>
                  <Alert severity="success" sx={{ mb: 2 }}>Vous êtes inscrit(e) à cette formation</Alert>
                  <Button
                    fullWidth variant="outlined" color="error"
                    onClick={() => desinscireMutation.mutate()} disabled={desinscireMutation.isPending}
                  >
                    Se désinscrire
                  </Button>
                </>
              ) : (
                <>
                  <Typography variant="body2" color="text.secondary" mb={2}>
                    Inscrivez-vous pour accéder aux quizz et suivre votre progression.
                  </Typography>
                  <Button
                    fullWidth variant="contained"
                    onClick={() => inscrireMutation.mutate()} disabled={inscrireMutation.isPending || formation.statut === 'archivée'}
                  >
                    {inscrireMutation.isPending ? 'Inscription...' : "S'inscrire"}
                  </Button>
                </>
              )}
            </CardContent>
          </Card>
        </Grid>
      </Grid>

      {/* Delete Dialog */}
      <Dialog open={deleteOpen} onClose={() => setDeleteOpen(false)}>
        <DialogTitle>Supprimer cette formation ?</DialogTitle>
        <DialogContent><Typography>Cette action est irréversible.</Typography></DialogContent>
        <DialogActions>
          <Button onClick={() => setDeleteOpen(false)}>Annuler</Button>
          <Button color="error" variant="contained" onClick={() => deleteMutation.mutate()} disabled={deleteMutation.isPending}>Supprimer</Button>
        </DialogActions>
      </Dialog>
    </Box>
  );
}
