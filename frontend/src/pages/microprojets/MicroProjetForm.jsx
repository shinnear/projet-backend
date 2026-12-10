import React, { useEffect } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { useForm } from 'react-hook-form';
import {
  Box, Card, CardContent, TextField, Button, Typography,
  MenuItem, Grid, Alert, Chip, Stack,
} from '@mui/material';
import { ArrowBackOutlined, SaveOutlined } from '@mui/icons-material';
import { microprojetsAPI } from '../../api/microprojets';
import PageHeader from '../../components/PageHeader';

const STATUTS = ['ouvert', 'en_cours', 'terminé'];

export default function MicroProjetForm() {
  const { id } = useParams();
  const navigate = useNavigate();
  const qc = useQueryClient();
  const isEdit = Boolean(id);

  const { data: domainesData } = useQuery({
    queryKey: ['domaines'],
    queryFn:  () => microprojetsAPI.getDomaines(),
  });
  const domaines = domainesData?.data?.domaines || [];

  const { data } = useQuery({
    queryKey: ['microprojet', id],
    queryFn:  () => microprojetsAPI.getById(id),
    enabled:  isEdit,
  });
  const projet = data?.data;

  const { register, handleSubmit, reset, setValue, watch, formState: { errors } } = useForm({
    defaultValues: { statut: 'ouvert', competencesRequises: [] },
  });

  const competences = watch('competencesRequises') || [];
  const [compInput, setCompInput] = React.useState('');

  useEffect(() => {
    if (projet) {
      reset({
        titre:               projet.titre,
        description:         projet.description,
        domaineId:           projet.domaineId?._id || projet.domaineId,
        competencesRequises: projet.competencesRequises || [],
        budget:              projet.budget,
        statut:              projet.statut,
      });
    }
  }, [projet, reset]);

  const mutation = useMutation({
    mutationFn: (d) => isEdit ? microprojetsAPI.update(id, d) : microprojetsAPI.create(d),
    onSuccess: (res) => {
      qc.invalidateQueries(['microprojets']);
      navigate(`/microprojets/${res.data.projet._id}`);
    },
  });

  const addCompetence = () => {
    const val = compInput.trim();
    if (val && !competences.includes(val)) { setValue('competencesRequises', [...competences, val]); setCompInput(''); }
  };
  const removeCompetence = (c) => setValue('competencesRequises', competences.filter(x => x !== c));

  const onSubmit = (d) => mutation.mutate({ ...d, budget: d.budget ? Number(d.budget) : undefined });

  return (
    <Box>
      <Button startIcon={<ArrowBackOutlined />} onClick={() => navigate('/microprojets')} sx={{ mb: 2 }}>Retour</Button>
      <PageHeader title={isEdit ? 'Modifier le projet' : 'Créer un microprojet'} />

      {mutation.isError && <Alert severity="error" sx={{ mb: 2 }}>{mutation.error?.response?.data?.message}</Alert>}

      <Card>
        <CardContent sx={{ p: 3 }}>
          <Box component="form" onSubmit={handleSubmit(onSubmit)}>
            <Grid container spacing={2}>
              <Grid item xs={12}>
                <TextField fullWidth label="Titre du projet" {...register('titre', { required: 'Requis' })} error={!!errors.titre} helperText={errors.titre?.message} />
              </Grid>
              <Grid item xs={12}>
                <TextField fullWidth multiline rows={4} label="Description" {...register('description')} />
              </Grid>
              <Grid item xs={12} sm={6}>
                <TextField
                  fullWidth select label="Domaine" defaultValue=""
                  {...register('domaineId', { required: 'Veuillez choisir un domaine' })}
                  error={!!errors.domaineId} helperText={errors.domaineId?.message}
                >
                  {domaines.map(d => (
                    <MenuItem key={d._id} value={d._id}>
                      {d.icone} {d.nom}
                    </MenuItem>
                  ))}
                </TextField>
              </Grid>
              <Grid item xs={12} sm={6}>
                <TextField fullWidth type="number" label="Budget (€)" {...register('budget')} placeholder="ex: 5000" />
              </Grid>
              {isEdit && (
                <Grid item xs={12} sm={6}>
                  <TextField fullWidth select label="Statut" defaultValue="ouvert" {...register('statut')}>
                    {STATUTS.map(s => <MenuItem key={s} value={s}>{s}</MenuItem>)}
                  </TextField>
                </Grid>
              )}

              {/* Compétences */}
              <Grid item xs={12}>
                <Typography variant="subtitle2" gutterBottom>Compétences recherchées</Typography>
                <Box sx={{ display: 'flex', gap: 1, mb: 1 }}>
                  <TextField
                    size="small" value={compInput} onChange={(e) => setCompInput(e.target.value)}
                    onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); addCompetence(); } }}
                    placeholder="ex: React" sx={{ flex: 1 }}
                  />
                  <Button variant="outlined" size="small" onClick={addCompetence}>Ajouter</Button>
                </Box>
                <Stack direction="row" spacing={1} flexWrap="wrap" gap={1}>
                  {competences.map(c => (
                    <Chip key={c} label={c} onDelete={() => removeCompetence(c)} size="small" color="primary" variant="outlined" />
                  ))}
                </Stack>
              </Grid>
            </Grid>

            <Box sx={{ display: 'flex', gap: 2, mt: 3 }}>
              <Button type="submit" variant="contained" startIcon={<SaveOutlined />} disabled={mutation.isPending}>
                {mutation.isPending ? 'Enregistrement...' : isEdit ? 'Enregistrer' : 'Créer le projet'}
              </Button>
              <Button variant="outlined" onClick={() => navigate('/microprojets')}>Annuler</Button>
            </Box>
          </Box>
        </CardContent>
      </Card>
    </Box>
  );
}
