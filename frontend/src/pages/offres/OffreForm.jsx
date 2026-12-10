import React, { useEffect } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { useForm, Controller } from 'react-hook-form';
import {
  Box, Card, CardContent, TextField, Button, Typography,
  MenuItem, Grid, Alert, Chip, Stack,
} from '@mui/material';
import { ArrowBackOutlined, SaveOutlined } from '@mui/icons-material';
import { offresAPI } from '../../api/offres';
import PageHeader from '../../components/PageHeader';

const CONTRACT_TYPES = ['CDI', 'CDD', 'stage', 'freelance'];

export default function OffreForm() {
  const { id } = useParams();
  const navigate = useNavigate();
  const qc = useQueryClient();
  const isEdit = Boolean(id);

  const { data } = useQuery({ queryKey: ['offre', id], queryFn: () => offresAPI.getById(id), enabled: isEdit });
  const offre = data?.data;

  const { register, handleSubmit, reset, setValue, watch, formState: { errors } } = useForm({
    defaultValues: { typeContrat: 'CDI', statut: 'active', competencesRequises: [] },
  });

  const competences = watch('competencesRequises') || [];

  useEffect(() => {
    if (offre) {
      reset({
        titre:               offre.titre,
        description:         offre.description,
        domaine:             offre.domaine,
        typeContrat:         offre.typeContrat,
        localisation:        offre.localisation,
        salaire:             offre.salaire,
        dateLimite:          offre.dateLimite ? offre.dateLimite.split('T')[0] : '',
        statut:              offre.statut,
        competencesRequises: offre.competencesRequises || [],
      });
    }
  }, [offre, reset]);

  const mutation = useMutation({
    mutationFn: (d) => isEdit ? offresAPI.update(id, d) : offresAPI.create(d),
    onSuccess: (res) => {
      qc.invalidateQueries(['offres']);
      navigate(`/offres/${res.data.offre._id}`);
    },
  });

  const [compInput, setCompInput] = React.useState('');
  const addCompetence = () => {
    const val = compInput.trim();
    if (val && !competences.includes(val)) {
      setValue('competencesRequises', [...competences, val]);
      setCompInput('');
    }
  };
  const removeCompetence = (c) => setValue('competencesRequises', competences.filter(x => x !== c));

  const onSubmit = (d) => {
    mutation.mutate({ ...d, salaire: d.salaire ? Number(d.salaire) : undefined });
  };

  return (
    <Box>
      <Button startIcon={<ArrowBackOutlined />} onClick={() => navigate('/offres')} sx={{ mb: 2 }}>Retour</Button>
      <PageHeader title={isEdit ? "Modifier l'offre" : "Publier une offre"} />

      {mutation.isError && <Alert severity="error" sx={{ mb: 2 }}>{mutation.error?.response?.data?.message}</Alert>}

      <Card>
        <CardContent sx={{ p: 3 }}>
          <Box component="form" onSubmit={handleSubmit(onSubmit)}>
            <Grid container spacing={2}>
              <Grid item xs={12}>
                <TextField fullWidth label="Titre du poste" {...register('titre', { required: 'Requis' })} error={!!errors.titre} helperText={errors.titre?.message} />
              </Grid>
              <Grid item xs={12}>
                <TextField fullWidth multiline rows={5} label="Description" {...register('description', { required: 'Requis' })} error={!!errors.description} helperText={errors.description?.message} />
              </Grid>
              <Grid item xs={12} sm={6}>
                <TextField fullWidth select label="Type de contrat" defaultValue="CDI" {...register('typeContrat', { required: 'Requis' })}>
                  {CONTRACT_TYPES.map(t => <MenuItem key={t} value={t}>{t}</MenuItem>)}
                </TextField>
              </Grid>
              <Grid item xs={12} sm={6}>
                <TextField fullWidth label="Domaine" {...register('domaine')} placeholder="ex: Développement Web" />
              </Grid>
              <Grid item xs={12} sm={6}>
                <TextField fullWidth label="Localisation" {...register('localisation')} placeholder="ex: Paris, Remote" />
              </Grid>
              <Grid item xs={12} sm={6}>
                <TextField fullWidth type="number" label="Salaire annuel (€)" {...register('salaire')} placeholder="ex: 45000" />
              </Grid>
              <Grid item xs={12} sm={6}>
                <TextField fullWidth type="date" label="Date limite" {...register('dateLimite')} InputLabelProps={{ shrink: true }} />
              </Grid>
              {isEdit && (
                <Grid item xs={12} sm={6}>
                  <TextField fullWidth select label="Statut" defaultValue="active" {...register('statut')}>
                    <MenuItem value="active">Active</MenuItem>
                    <MenuItem value="fermée">Fermée</MenuItem>
                  </TextField>
                </Grid>
              )}

              {/* Competences */}
              <Grid item xs={12}>
                <Typography variant="subtitle2" gutterBottom>Compétences requises</Typography>
                <Box sx={{ display: 'flex', gap: 1, mb: 1 }}>
                  <TextField
                    size="small" value={compInput} onChange={(e) => setCompInput(e.target.value)}
                    onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); addCompetence(); } }}
                    placeholder="ex: JavaScript" sx={{ flex: 1 }}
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
                {mutation.isPending ? 'Enregistrement...' : isEdit ? 'Enregistrer les modifications' : "Publier l'offre"}
              </Button>
              <Button variant="outlined" onClick={() => navigate('/offres')}>Annuler</Button>
            </Box>
          </Box>
        </CardContent>
      </Card>
    </Box>
  );
}
