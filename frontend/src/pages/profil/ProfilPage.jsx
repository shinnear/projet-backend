import React, { useState, useEffect } from 'react';
import { useForm, useWatch } from 'react-hook-form';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  Box, Card, CardContent, Typography, Button, TextField, Grid,
  Avatar, Alert, Divider, Chip, Stack, IconButton, InputAdornment,
  Tab, Tabs, CircularProgress,
} from '@mui/material';
import {
  EditOutlined, SaveOutlined, LockOutlined,
  Visibility, VisibilityOff, StarOutlined,
} from '@mui/icons-material';
import { usersAPI } from '../../api/users';
import { authAPI }  from '../../api/auth';
import { useAuth }  from '../../contexts/AuthContext';
import PageHeader   from '../../components/PageHeader';
import dayjs from 'dayjs';

const ROLE_COLOR = {
  candidat:   'primary',
  recruteur:  'secondary',
  formateur:  'success',
  superadmin: 'error',
};

function TabPanel({ children, value, index }) {
  return value === index ? <Box sx={{ pt: 3 }}>{children}</Box> : null;
}

// ── Competences editor (isolated to avoid re-render loops) ───────────
function CompetencesEditor({ control, setValue }) {
  const competences = useWatch({ control, name: 'competences', defaultValue: [] });
  const [input, setInput] = useState('');

  const add = () => {
    const v = input.trim();
    if (v && !competences.includes(v)) {
      setValue('competences', [...competences, v], { shouldDirty: true });
      setInput('');
    }
  };

  const remove = (c) => {
    setValue('competences', competences.filter((x) => x !== c), { shouldDirty: true });
  };

  return (
    <Box>
      <Typography variant="subtitle2" gutterBottom>Compétences</Typography>
      <Box sx={{ display: 'flex', gap: 1, mb: 1 }}>
        <TextField
          size="small" value={input}
          onChange={(e) => setInput(e.target.value)}
          onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); add(); } }}
          placeholder="Ajouter une compétence"
          sx={{ flex: 1 }}
        />
        <Button size="small" variant="outlined" onClick={add}>Ajouter</Button>
      </Box>
      <Stack direction="row" flexWrap="wrap" gap={1}>
        {competences.map((c) => (
          <Chip key={c} label={c} size="small" onDelete={() => remove(c)} />
        ))}
      </Stack>
    </Box>
  );
}

// ── Main page ────────────────────────────────────────────────────────
export default function ProfilPage() {
  const { user, updateUser } = useAuth();
  const qc = useQueryClient();

  const [tab,     setTab]     = useState(0);
  const [editing, setEditing] = useState(false);
  const [showPwd, setShowPwd] = useState(false);
  const [showNew, setShowNew] = useState(false);
  const [msg,     setMsg]     = useState('');
  const [err,     setErr]     = useState('');

  // ── Fetch full user ────────────────────────────────────────────────
  const { data, isLoading } = useQuery({
    queryKey: ['user', user?.id],
    queryFn:  () => usersAPI.getById(user?.id),
    enabled:  !!user?.id,
  });
  const fullUser = data?.data;

  // ── Fetch avis ─────────────────────────────────────────────────────
  const { data: avisData } = useQuery({
    queryKey: ['avis', user?.id],
    queryFn:  () => usersAPI.getAvis(user?.id),
    enabled:  !!user?.id,
  });
  const avis    = avisData?.data?.avis    || [];
  const moyenne = avisData?.data?.moyenne || null;

  // ── Profile form ───────────────────────────────────────────────────
  const {
    register, handleSubmit, setValue, reset, control,
    formState: { errors },
  } = useForm({ defaultValues: { nom: '', prenom: '', competences: [] } });

  // Pre-fill form when user data loads
  useEffect(() => {
    if (fullUser) {
      reset({
        nom:          fullUser.nom        || '',
        prenom:       fullUser.prenom     || '',
        competences:  fullUser.competences || [],
      });
    }
  }, [fullUser, reset]);

  const profileMutation = useMutation({
    mutationFn: (d) => usersAPI.update(user?.id, d),
    onSuccess: (res) => {
      setMsg('Profil mis à jour !');
      setEditing(false);
      updateUser(res.data.user);
      qc.invalidateQueries(['user', user?.id]);
    },
    onError: (e) => setErr(e.response?.data?.message || 'Erreur lors de la mise à jour'),
  });

  const startEdit = () => {
    reset({
      nom:         fullUser?.nom         || '',
      prenom:      fullUser?.prenom      || '',
      competences: fullUser?.competences || [],
    });
    setEditing(true);
  };

  // ── Password form ──────────────────────────────────────────────────
  const {
    register: regPwd, handleSubmit: handlePwd, reset: resetPwd,
    formState: { errors: pwdErrors },
  } = useForm();

  const pwdMutation = useMutation({
    mutationFn: (d) => authAPI.changePassword(d),
    onSuccess: () => {
      setMsg('Mot de passe modifié avec succès !');
      resetPwd();
    },
    onError: (e) => setErr(e.response?.data?.message || 'Erreur'),
  });

  // ── Loading state ──────────────────────────────────────────────────
  if (isLoading) {
    return (
      <Box sx={{ display: 'flex', justifyContent: 'center', mt: 10 }}>
        <CircularProgress />
      </Box>
    );
  }

  return (
    <Box>
      <PageHeader title="Mon profil" />

      {msg && (
        <Alert severity="success" sx={{ mb: 2 }} onClose={() => setMsg('')}>
          {msg}
        </Alert>
      )}
      {err && (
        <Alert severity="error" sx={{ mb: 2 }} onClose={() => setErr('')}>
          {err}
        </Alert>
      )}

      <Grid container spacing={3}>
        {/* ── Left: profile card ──────────────────────────────────── */}
        <Grid item xs={12} md={4}>
          <Card>
            <CardContent sx={{ textAlign: 'center', py: 4 }}>
              {/* Avatar */}
              <Avatar sx={{ width: 80, height: 80, bgcolor: 'primary.main', fontSize: 28, mx: 'auto', mb: 2 }}>
                {fullUser?.prenom?.[0]}{fullUser?.nom?.[0]}
              </Avatar>

              <Typography variant="h6" fontWeight={700}>
                {fullUser?.prenom} {fullUser?.nom}
              </Typography>
              <Typography variant="body2" color="text.secondary" mb={1}>
                {fullUser?.email}
              </Typography>
              <Chip
                label={fullUser?.role}
                color={ROLE_COLOR[fullUser?.role] || 'default'}
                size="small"
                sx={{ mb: 2 }}
              />

              {/* Average rating */}
              {moyenne && (
                <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 0.5, mb: 2 }}>
                  <StarOutlined sx={{ color: 'warning.main', fontSize: 20 }} />
                  <Typography variant="body2" fontWeight={600}>{moyenne}/5</Typography>
                  <Typography variant="caption" color="text.secondary">
                    ({avis.length} avis)
                  </Typography>
                </Box>
              )}

              <Divider sx={{ mb: 2 }} />

              <Typography variant="caption" color="text.secondary">
                Membre depuis{' '}
                {fullUser?.createdAt
                  ? dayjs(fullUser.createdAt).format('DD/MM/YYYY')
                  : '—'}
              </Typography>

              {/* Competences preview */}
              {fullUser?.competences?.length > 0 && (
                <Box mt={2}>
                  <Typography variant="caption" color="text.secondary" fontWeight={600}>
                    COMPÉTENCES
                  </Typography>
                  <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 0.5, mt: 1, justifyContent: 'center' }}>
                    {fullUser.competences.map((c) => (
                      <Chip key={c} label={c} size="small" />
                    ))}
                  </Box>
                </Box>
              )}
            </CardContent>
          </Card>
        </Grid>

        {/* ── Right: tabs ─────────────────────────────────────────── */}
        <Grid item xs={12} md={8}>
          <Card>
            <CardContent>
              <Tabs value={tab} onChange={(_, v) => setTab(v)} sx={{ mb: 1 }}>
                <Tab label="Informations" />
                <Tab label="Mot de passe" />
                <Tab label={`Avis reçus (${avis.length})`} />
              </Tabs>

              {/* ── Tab 0: profile info ───────────────────────────── */}
              <TabPanel value={tab} index={0}>
                {!editing ? (
                  <Box>
                    <Box sx={{ display: 'flex', justifyContent: 'flex-end', mb: 2 }}>
                      <Button
                        startIcon={<EditOutlined />}
                        variant="outlined"
                        size="small"
                        onClick={startEdit}
                      >
                        Modifier le profil
                      </Button>
                    </Box>

                    <Grid container spacing={2}>
                      {[
                        { label: 'Nom',    value: fullUser?.nom },
                        { label: 'Prénom', value: fullUser?.prenom },
                        { label: 'Email',  value: fullUser?.email },
                        { label: 'Rôle',   value: fullUser?.role },
                      ].map(({ label, value }) => (
                        <Grid item xs={12} sm={6} key={label}>
                          <Typography variant="caption" color="text.secondary" fontWeight={600}>
                            {label.toUpperCase()}
                          </Typography>
                          <Typography variant="body1">{value || '—'}</Typography>
                          <Divider sx={{ mt: 1 }} />
                        </Grid>
                      ))}
                    </Grid>

                    {/* Competences in view mode */}
                    {fullUser?.competences?.length > 0 && (
                      <Box mt={2}>
                        <Typography variant="caption" color="text.secondary" fontWeight={600}>
                          COMPÉTENCES
                        </Typography>
                        <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 0.5, mt: 1 }}>
                          {fullUser.competences.map((c) => (
                            <Chip key={c} label={c} size="small" />
                          ))}
                        </Box>
                      </Box>
                    )}
                  </Box>
                ) : (
                  <Box
                    component="form"
                    onSubmit={handleSubmit((d) => profileMutation.mutate(d))}
                  >
                    <Grid container spacing={2}>
                      <Grid item xs={12} sm={6}>
                        <TextField
                          fullWidth label="Nom"
                          {...register('nom', { required: 'Le nom est requis' })}
                          error={!!errors.nom}
                          helperText={errors.nom?.message}
                        />
                      </Grid>
                      <Grid item xs={12} sm={6}>
                        <TextField
                          fullWidth label="Prénom"
                          {...register('prenom', { required: 'Le prénom est requis' })}
                          error={!!errors.prenom}
                          helperText={errors.prenom?.message}
                        />
                      </Grid>
                      <Grid item xs={12}>
                        <CompetencesEditor control={control} setValue={setValue} />
                      </Grid>
                    </Grid>

                    <Box sx={{ display: 'flex', gap: 2, mt: 3 }}>
                      <Button
                        type="submit"
                        variant="contained"
                        startIcon={<SaveOutlined />}
                        disabled={profileMutation.isPending}
                      >
                        {profileMutation.isPending ? 'Enregistrement...' : 'Enregistrer'}
                      </Button>
                      <Button variant="outlined" onClick={() => setEditing(false)}>
                        Annuler
                      </Button>
                    </Box>
                  </Box>
                )}
              </TabPanel>

              {/* ── Tab 1: password ───────────────────────────────── */}
              <TabPanel value={tab} index={1}>
                <Box
                  component="form"
                  onSubmit={handlePwd((d) => pwdMutation.mutate(d))}
                  sx={{ maxWidth: 400 }}
                >
                  <TextField
                    fullWidth label="Mot de passe actuel" margin="normal"
                    type={showPwd ? 'text' : 'password'}
                    {...regPwd('currentPassword', { required: 'Requis' })}
                    error={!!pwdErrors.currentPassword}
                    helperText={pwdErrors.currentPassword?.message}
                    InputProps={{
                      endAdornment: (
                        <InputAdornment position="end">
                          <IconButton onClick={() => setShowPwd((p) => !p)} edge="end">
                            {showPwd ? <VisibilityOff /> : <Visibility />}
                          </IconButton>
                        </InputAdornment>
                      ),
                    }}
                  />
                  <TextField
                    fullWidth label="Nouveau mot de passe" margin="normal"
                    type={showNew ? 'text' : 'password'}
                    {...regPwd('newPassword', {
                      required: 'Requis',
                      minLength: { value: 6, message: 'Minimum 6 caractères' },
                    })}
                    error={!!pwdErrors.newPassword}
                    helperText={pwdErrors.newPassword?.message}
                    InputProps={{
                      endAdornment: (
                        <InputAdornment position="end">
                          <IconButton onClick={() => setShowNew((p) => !p)} edge="end">
                            {showNew ? <VisibilityOff /> : <Visibility />}
                          </IconButton>
                        </InputAdornment>
                      ),
                    }}
                  />
                  <Button
                    type="submit"
                    variant="contained"
                    startIcon={<LockOutlined />}
                    sx={{ mt: 2 }}
                    disabled={pwdMutation.isPending}
                  >
                    {pwdMutation.isPending ? 'Modification...' : 'Changer le mot de passe'}
                  </Button>
                </Box>
              </TabPanel>

              {/* ── Tab 2: avis received ──────────────────────────── */}
              <TabPanel value={tab} index={2}>
                {avis.length === 0 ? (
                  <Typography color="text.secondary" variant="body2">
                    Aucun avis reçu pour le moment.
                  </Typography>
                ) : (
                  <Stack spacing={2}>
                    {avis.map((a) => (
                      <Box
                        key={a._id}
                        sx={{ p: 2, border: '1px solid #e0e0e0', borderRadius: 2 }}
                      >
                        <Box sx={{ display: 'flex', justifyContent: 'space-between', mb: 1 }}>
                          {/* Author */}
                          <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                            <Avatar sx={{ width: 28, height: 28, bgcolor: 'secondary.main', fontSize: 12 }}>
                              {a.auteurId?.prenom?.[0]}{a.auteurId?.nom?.[0]}
                            </Avatar>
                            <Typography variant="body2" fontWeight={600}>
                              {a.auteurId?.prenom} {a.auteurId?.nom}
                            </Typography>
                          </Box>

                          {/* Stars */}
                          <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.3 }}>
                            {[1, 2, 3, 4, 5].map((n) => (
                              <StarOutlined
                                key={n}
                                sx={{
                                  fontSize: 18,
                                  color: n <= a.note ? 'warning.main' : 'grey.300',
                                }}
                              />
                            ))}
                            <Typography variant="caption" color="text.secondary" ml={0.5}>
                              {a.note}/5
                            </Typography>
                          </Box>
                        </Box>

                        {a.commentaire && (
                          <Typography
                            variant="body2"
                            color="text.secondary"
                            sx={{ fontStyle: 'italic', mb: 0.5 }}
                          >
                            "{a.commentaire}"
                          </Typography>
                        )}

                        <Typography variant="caption" color="text.disabled">
                          {dayjs(a.createdAt).format('DD/MM/YYYY')}
                        </Typography>
                      </Box>
                    ))}
                  </Stack>
                )}
              </TabPanel>
            </CardContent>
          </Card>
        </Grid>
      </Grid>
    </Box>
  );
}
