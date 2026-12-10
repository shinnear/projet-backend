import React, { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { useForm, useFieldArray } from 'react-hook-form';
import {
  Box, Card, CardContent, Typography, Button, TextField, Grid,
  IconButton, Divider, Alert, Chip, Stack, Tabs, Tab,
  Dialog, DialogTitle, DialogContent, DialogActions, Tooltip,
} from '@mui/material';
import {
  AddOutlined, DeleteOutlined, SaveOutlined, EditOutlined,
  WorkHistoryOutlined, SchoolOutlined, CodeOutlined,
  TranslateOutlined, LinkedIn, DescriptionOutlined,
} from '@mui/icons-material';
import { candidaturesAPI } from '../../api/candidatures';
import { useAuth } from '../../contexts/AuthContext';
import PageHeader from '../../components/PageHeader';
import EmptyState from '../../components/EmptyState';

function TabPanel({ children, value, index }) {
  return value === index ? <Box sx={{ pt: 2 }}>{children}</Box> : null;
}

export default function CVPage() {
  const { user } = useAuth();
  const qc = useQueryClient();
  const [tab,        setTab]        = useState(0);
  const [editCvId,   setEditCvId]   = useState(null);
  const [createOpen, setCreateOpen] = useState(false);
  const [deleteId,   setDeleteId]   = useState(null);
  const [msg,        setMsg]        = useState('');
  const [err,        setErr]        = useState('');

  const { data, isLoading } = useQuery({
    queryKey: ['cvs', user?.id],
    queryFn:  () => candidaturesAPI.getCVsByUser(user?.id),
    enabled:  !!user?.id,
  });
  const cvs = data?.data?.cvs || [];

  // ── Form setup ──────────────────────────────────────────────────
  const { register, handleSubmit, reset, control, setValue, watch, formState: { errors } } = useForm({
    defaultValues: {
      titre: '',
      experiences: [],
      formations: [],
      competences: [],
      langues: [],
      lienLinkedin: '',
    },
  });

  const { fields: expFields,  append: appendExp,  remove: removeExp  } = useFieldArray({ control, name: 'experiences' });
  const { fields: formFields, append: appendForm, remove: removeForm } = useFieldArray({ control, name: 'formations' });

  const competences = watch('competences') || [];
  const langues     = watch('langues')     || [];
  const [compInput, setCompInput] = useState('');
  const [langInput, setLangInput] = useState('');

  const openCreate = () => {
    reset({ titre: '', experiences: [], formations: [], competences: [], langues: [], lienLinkedin: '' });
    setEditCvId(null);
    setCreateOpen(true);
  };

  const openEdit = (cv) => {
    reset({
      titre:        cv.titre,
      experiences:  cv.experiences  || [],
      formations:   cv.formations   || [],
      competences:  cv.competences  || [],
      langues:      cv.langues      || [],
      lienLinkedin: cv.lienLinkedin || '',
    });
    setEditCvId(cv._id);
    setCreateOpen(true);
  };

  const saveMutation = useMutation({
    mutationFn: (d) => editCvId ? candidaturesAPI.updateCV(editCvId, d) : candidaturesAPI.createCV(d),
    onSuccess: () => {
      setMsg(editCvId ? 'CV mis à jour !' : 'CV créé avec succès !');
      setCreateOpen(false);
      qc.invalidateQueries(['cvs', user?.id]);
    },
    onError: (e) => setErr(e.response?.data?.message || 'Erreur'),
  });

  const deleteMutation = useMutation({
    mutationFn: (id) => candidaturesAPI.deleteCV(id),
    onSuccess: () => { setMsg('CV supprimé'); setDeleteId(null); qc.invalidateQueries(['cvs', user?.id]); },
    onError: (e) => setErr(e.response?.data?.message || 'Impossible de supprimer (CV utilisé dans une candidature)'),
  });

  const addCompetence = () => {
    const v = compInput.trim();
    if (v && !competences.includes(v)) { setValue('competences', [...competences, v]); setCompInput(''); }
  };
  const addLangue = () => {
    const v = langInput.trim();
    if (v && !langues.includes(v)) { setValue('langues', [...langues, v]); setLangInput(''); }
  };

  const onSubmit = (d) => saveMutation.mutate(d);

  if (isLoading) return null;

  return (
    <Box>
      <PageHeader
        title="Mon CV"
        subtitle={`${cvs.length} CV créé(s)`}
        action={{ label: 'Créer un CV', icon: <AddOutlined />, onClick: openCreate }}
      />

      {msg && <Alert severity="success" sx={{ mb: 2 }} onClose={() => setMsg('')}>{msg}</Alert>}
      {err && <Alert severity="error"   sx={{ mb: 2 }} onClose={() => setErr('')}>{err}</Alert>}

      {cvs.length === 0 ? (
        <EmptyState
          title="Aucun CV créé"
          subtitle="Créez votre premier CV pour postuler aux offres"
          action={{ label: 'Créer mon CV', onClick: openCreate }}
        />
      ) : (
        <Grid container spacing={2}>
          {cvs.map((cv) => (
            <Grid item xs={12} md={6} key={cv._id}>
              <Card sx={{ '&:hover': { boxShadow: 4 }, transition: 'box-shadow 0.2s' }}>
                <CardContent>
                  <Box sx={{ display: 'flex', justifyContent: 'space-between', mb: 2 }}>
                    <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                      <DescriptionOutlined color="primary" />
                      <Typography variant="h6" fontWeight={600}>{cv.titre || 'Mon CV'}</Typography>
                    </Box>
                    <Box>
                      <Tooltip title="Modifier">
                        <IconButton size="small" onClick={() => openEdit(cv)}><EditOutlined fontSize="small" /></IconButton>
                      </Tooltip>
                      <Tooltip title="Supprimer">
                        <IconButton size="small" color="error" onClick={() => setDeleteId(cv._id)}><DeleteOutlined fontSize="small" /></IconButton>
                      </Tooltip>
                    </Box>
                  </Box>

                  {/* Experiences */}
                  {cv.experiences?.length > 0 && (
                    <Box mb={1.5}>
                      <Typography variant="caption" color="text.secondary" fontWeight={600}>
                        <WorkHistoryOutlined sx={{ fontSize: 12, mr: 0.5 }} />EXPÉRIENCES
                      </Typography>
                      {cv.experiences.slice(0, 2).map((e, i) => (
                        <Typography key={i} variant="body2" sx={{ mt: 0.5 }}>
                          {e.poste} — <span style={{ color: '#666' }}>{e.entreprise}</span>
                        </Typography>
                      ))}
                      {cv.experiences.length > 2 && <Typography variant="caption" color="text.secondary">+{cv.experiences.length - 2} autres</Typography>}
                    </Box>
                  )}

                  {/* Competences */}
                  {cv.competences?.length > 0 && (
                    <Box mb={1.5}>
                      <Typography variant="caption" color="text.secondary" fontWeight={600}>
                        <CodeOutlined sx={{ fontSize: 12, mr: 0.5 }} />COMPÉTENCES
                      </Typography>
                      <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 0.5, mt: 0.5 }}>
                        {cv.competences.slice(0, 5).map(c => <Chip key={c} label={c} size="small" />)}
                        {cv.competences.length > 5 && <Chip label={`+${cv.competences.length - 5}`} size="small" variant="outlined" />}
                      </Box>
                    </Box>
                  )}

                  {/* Langues */}
                  {cv.langues?.length > 0 && (
                    <Box>
                      <Typography variant="caption" color="text.secondary" fontWeight={600}>
                        <TranslateOutlined sx={{ fontSize: 12, mr: 0.5 }} />LANGUES
                      </Typography>
                      <Box sx={{ display: 'flex', gap: 0.5, mt: 0.5 }}>
                        {cv.langues.map(l => <Chip key={l} label={l} size="small" variant="outlined" />)}
                      </Box>
                    </Box>
                  )}

                  {cv.lienLinkedin && (
                    <Box mt={1}>
                      <Chip icon={<LinkedIn />} label="LinkedIn" size="small" color="primary" component="a" href={cv.lienLinkedin} target="_blank" clickable />
                    </Box>
                  )}
                </CardContent>
              </Card>
            </Grid>
          ))}
        </Grid>
      )}

      {/* Create/Edit Dialog */}
      <Dialog open={createOpen} onClose={() => setCreateOpen(false)} maxWidth="md" fullWidth>
        <DialogTitle>{editCvId ? 'Modifier le CV' : 'Créer un CV'}</DialogTitle>
        <DialogContent dividers>
          <Box component="form" id="cv-form" onSubmit={handleSubmit(onSubmit)}>
            <TextField fullWidth label="Titre du CV" margin="normal" {...register('titre')} placeholder="ex: Développeur Full Stack Senior" />

            <Tabs value={tab} onChange={(_, v) => setTab(v)} sx={{ mb: 1 }}>
              <Tab label="Expériences" icon={<WorkHistoryOutlined />} iconPosition="start" />
              <Tab label="Formations" icon={<SchoolOutlined />} iconPosition="start" />
              <Tab label="Compétences & Langues" icon={<CodeOutlined />} iconPosition="start" />
            </Tabs>

            {/* Experiences */}
            <TabPanel value={tab} index={0}>
              {expFields.map((field, i) => (
                <Card key={field.id} sx={{ mb: 2, bgcolor: 'grey.50' }}>
                  <CardContent sx={{ pb: '12px !important' }}>
                    <Box sx={{ display: 'flex', justifyContent: 'flex-end' }}>
                      <IconButton size="small" color="error" onClick={() => removeExp(i)}><DeleteOutlined fontSize="small" /></IconButton>
                    </Box>
                    <Grid container spacing={1}>
                      <Grid item xs={12} sm={6}>
                        <TextField fullWidth size="small" label="Poste" {...register(`experiences.${i}.poste`, { required: 'Requis' })} />
                      </Grid>
                      <Grid item xs={12} sm={6}>
                        <TextField fullWidth size="small" label="Entreprise" {...register(`experiences.${i}.entreprise`, { required: 'Requis' })} />
                      </Grid>
                      <Grid item xs={12} sm={6}>
                        <TextField fullWidth size="small" type="date" label="Date début" InputLabelProps={{ shrink: true }} {...register(`experiences.${i}.dateDebut`)} />
                      </Grid>
                      <Grid item xs={12} sm={6}>
                        <TextField fullWidth size="small" type="date" label="Date fin" InputLabelProps={{ shrink: true }} {...register(`experiences.${i}.dateFin`)} helperText="Laisser vide si poste actuel" />
                      </Grid>
                      <Grid item xs={12}>
                        <TextField fullWidth size="small" multiline rows={2} label="Description" {...register(`experiences.${i}.description`)} />
                      </Grid>
                    </Grid>
                  </CardContent>
                </Card>
              ))}
              <Button startIcon={<AddOutlined />} onClick={() => appendExp({ poste: '', entreprise: '', dateDebut: '', dateFin: '', description: '' })}>
                Ajouter une expérience
              </Button>
            </TabPanel>

            {/* Formations */}
            <TabPanel value={tab} index={1}>
              {formFields.map((field, i) => (
                <Card key={field.id} sx={{ mb: 2, bgcolor: 'grey.50' }}>
                  <CardContent sx={{ pb: '12px !important' }}>
                    <Box sx={{ display: 'flex', justifyContent: 'flex-end' }}>
                      <IconButton size="small" color="error" onClick={() => removeForm(i)}><DeleteOutlined fontSize="small" /></IconButton>
                    </Box>
                    <Grid container spacing={1}>
                      <Grid item xs={12} sm={6}>
                        <TextField fullWidth size="small" label="Diplôme" {...register(`formations.${i}.diplome`, { required: 'Requis' })} />
                      </Grid>
                      <Grid item xs={12} sm={6}>
                        <TextField fullWidth size="small" label="Établissement" {...register(`formations.${i}.etablissement`, { required: 'Requis' })} />
                      </Grid>
                      <Grid item xs={12} sm={4}>
                        <TextField fullWidth size="small" type="number" label="Année" {...register(`formations.${i}.annee`)} />
                      </Grid>
                    </Grid>
                  </CardContent>
                </Card>
              ))}
              <Button startIcon={<AddOutlined />} onClick={() => appendForm({ diplome: '', etablissement: '', annee: '' })}>
                Ajouter une formation
              </Button>
            </TabPanel>

            {/* Compétences & Langues */}
            <TabPanel value={tab} index={2}>
              <Typography variant="subtitle2" gutterBottom>Compétences techniques</Typography>
              <Box sx={{ display: 'flex', gap: 1, mb: 1 }}>
                <TextField size="small" value={compInput} onChange={(e) => setCompInput(e.target.value)}
                  onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); addCompetence(); } }}
                  placeholder="ex: React" sx={{ flex: 1 }} />
                <Button variant="outlined" size="small" onClick={addCompetence}>Ajouter</Button>
              </Box>
              <Stack direction="row" spacing={1} flexWrap="wrap" gap={1} mb={3}>
                {competences.map(c => <Chip key={c} label={c} onDelete={() => setValue('competences', competences.filter(x => x !== c))} size="small" />)}
              </Stack>

              <Divider sx={{ mb: 2 }} />
              <Typography variant="subtitle2" gutterBottom>Langues</Typography>
              <Box sx={{ display: 'flex', gap: 1, mb: 1 }}>
                <TextField size="small" value={langInput} onChange={(e) => setLangInput(e.target.value)}
                  onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); addLangue(); } }}
                  placeholder="ex: Français" sx={{ flex: 1 }} />
                <Button variant="outlined" size="small" onClick={addLangue}>Ajouter</Button>
              </Box>
              <Stack direction="row" spacing={1} flexWrap="wrap" gap={1} mb={3}>
                {langues.map(l => <Chip key={l} label={l} onDelete={() => setValue('langues', langues.filter(x => x !== l))} size="small" />)}
              </Stack>

              <Divider sx={{ mb: 2 }} />
              <TextField fullWidth label="Lien LinkedIn" {...register('lienLinkedin')} placeholder="https://linkedin.com/in/votre-profil" />
            </TabPanel>
          </Box>
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setCreateOpen(false)}>Annuler</Button>
          <Button type="submit" form="cv-form" variant="contained" startIcon={<SaveOutlined />} disabled={saveMutation.isPending}>
            {saveMutation.isPending ? 'Enregistrement...' : 'Enregistrer le CV'}
          </Button>
        </DialogActions>
      </Dialog>

      {/* Delete Confirm */}
      <Dialog open={!!deleteId} onClose={() => setDeleteId(null)}>
        <DialogTitle>Supprimer ce CV ?</DialogTitle>
        <DialogContent><Typography>Un CV lié à une candidature ne peut pas être supprimé.</Typography></DialogContent>
        <DialogActions>
          <Button onClick={() => setDeleteId(null)}>Annuler</Button>
          <Button color="error" variant="contained" onClick={() => deleteMutation.mutate(deleteId)} disabled={deleteMutation.isPending}>Supprimer</Button>
        </DialogActions>
      </Dialog>
    </Box>
  );
}
