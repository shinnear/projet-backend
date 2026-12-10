import React, { useEffect } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { useForm } from 'react-hook-form';
import {
  Box, Card, CardContent, TextField, Button, Typography,
  MenuItem, Grid, Alert, Chip, Stack,
} from '@mui/material';
import { ArrowBackOutlined, SaveOutlined } from '@mui/icons-material';
import { formationsAPI } from '../../api/formations';
import PageHeader from '../../components/PageHeader';

const NIVEAUX = ['débutant', 'intermédiaire', 'avancé'];

export default function FormationForm() {
  const { id } = useParams();
  const navigate = useNavigate();
  const qc = useQueryClient();
  const isEdit = Boolean(id);

  const { data } = useQuery({ queryKey: ['formation', id], queryFn: () => formationsAPI.getById(id), enabled: isEdit });
  const formation = data?.data;

  const { register, handleSubmit, reset, setValue, watch, formState: { errors } } = useForm({
    defaultValues: { niveau: 'débutant', statut: 'active', contenu: [] },
  });

  const contenu = watch('contenu') || [];
  const [contenuInput, setContenuInput] = React.useState('');

  useEffect(() => {
    if (formation) {
      reset({
        titre:    formation.titre,
        description: formation.description,
        categorie:   formation.categorie,
        niveau:      formation.niveau,
        duree:       formation.duree,
        statut:      formation.statut,
        contenu:     formation.contenu || [],
      });
    }
  }, [formation, reset]);

  const mutation = useMutation({
    mutationFn: (d) => isEdit ? formationsAPI.update(id, d) : formationsAPI.create(d),
    onSuccess: (res) => {
      qc.invalidateQueries(['formations']);
      navigate(`/formations/${res.data.formation._id}`);
    },
  });

  const addContenu = () => {
    const val = contenuInput.trim();
    if (val) { setValue('contenu', [...contenu, val]); setContenuInput(''); }
  };
  const removeContenu = (item) => setValue('contenu', contenu.filter(c => c !== item));

  return (
    <Box>
      <Button startIcon={<ArrowBackOutlined />} onClick={() => navigate('/formations')} sx={{ mb: 2 }}>Retour</Button>
      <PageHeader title={isEdit ? 'Modifier la formation' : 'Créer une formation'} />

      {mutation.isError && <Alert severity="error" sx={{ mb: 2 }}>{mutation.error?.response?.data?.message}</Alert>}

      <Card>
        <CardContent sx={{ p: 3 }}>
          <Box component="form" onSubmit={handleSubmit((d) => mutation.mutate(d))}>
            <Grid container spacing={2}>
              <Grid item xs={12}>
                <TextField fullWidth label="Titre" {...register('titre', { required: 'Requis' })} error={!!errors.titre} helperText={errors.titre?.message} />
              </Grid>
              <Grid item xs={12}>
                <TextField fullWidth multiline rows={4} label="Description" {...register('description')} />
              </Grid>
              <Grid item xs={12} sm={6}>
                <TextField fullWidth label="Catégorie" {...register('categorie')} placeholder="ex: Développement Web" />
              </Grid>
              <Grid item xs={12} sm={6}>
                <TextField fullWidth select label="Niveau" defaultValue="débutant" {...register('niveau')}>
                  {NIVEAUX.map(n => <MenuItem key={n} value={n}>{n}</MenuItem>)}
                </TextField>
              </Grid>
              <Grid item xs={12} sm={6}>
                <TextField fullWidth label="Durée" {...register('duree')} placeholder="ex: 10h, 3 jours" />
              </Grid>
              {isEdit && (
                <Grid item xs={12} sm={6}>
                  <TextField fullWidth select label="Statut" defaultValue="active" {...register('statut')}>
                    <MenuItem value="active">Active</MenuItem>
                    <MenuItem value="archivée">Archivée</MenuItem>
                  </TextField>
                </Grid>
              )}

              {/* Contenu / programme */}
              <Grid item xs={12}>
                <Typography variant="subtitle2" gutterBottom>Programme (modules)</Typography>
                <Box sx={{ display: 'flex', gap: 1, mb: 1 }}>
                  <TextField
                    size="small" value={contenuInput} onChange={(e) => setContenuInput(e.target.value)}
                    onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); addContenu(); } }}
                    placeholder="ex: Introduction à Node.js" sx={{ flex: 1 }}
                  />
                  <Button variant="outlined" size="small" onClick={addContenu}>Ajouter</Button>
                </Box>
                <Stack spacing={0.5}>
                  {contenu.map((item, i) => (
                    <Box key={i} sx={{ display: 'flex', alignItems: 'center', gap: 1, p: 1, bgcolor: 'grey.50', borderRadius: 1 }}>
                      <Typography variant="body2" sx={{ flex: 1 }}>{i + 1}. {item}</Typography>
                      <Button size="small" color="error" onClick={() => removeContenu(item)}>Supprimer</Button>
                    </Box>
                  ))}
                </Stack>
              </Grid>
            </Grid>

            <Box sx={{ display: 'flex', gap: 2, mt: 3 }}>
              <Button type="submit" variant="contained" startIcon={<SaveOutlined />} disabled={mutation.isPending}>
                {mutation.isPending ? 'Enregistrement...' : isEdit ? 'Enregistrer' : 'Créer la formation'}
              </Button>
              <Button variant="outlined" onClick={() => navigate('/formations')}>Annuler</Button>
            </Box>
          </Box>
        </CardContent>
      </Card>
    </Box>
  );
}
