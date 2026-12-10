import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import {
  Box, Card, CardContent, TextField, Button, Typography,
  Alert, MenuItem, InputAdornment, IconButton, Divider,
} from '@mui/material';
import { Visibility, VisibilityOff, WorkOutline } from '@mui/icons-material';
import { authAPI } from '../../api/auth';
import { useAuth } from '../../contexts/AuthContext';

const ROLES = [
  { value: 'candidat',  label: 'Candidat — Je cherche un emploi / projet' },
  { value: 'recruteur', label: 'Recruteur — Je publie des offres' },
  { value: 'formateur', label: 'Formateur — Je crée des formations' },
];

export default function Register() {
  const { login } = useAuth();
  const navigate  = useNavigate();
  const [showPwd, setShowPwd] = useState(false);
  const [error,   setError]   = useState('');
  const [loading, setLoading] = useState(false);

  const { register, handleSubmit, formState: { errors }, watch } = useForm({
    defaultValues: { role: 'candidat' },
  });

  const onSubmit = async (data) => {
    setLoading(true);
    setError('');
    try {
      // competences: comma-separated string → array
      const payload = {
        ...data,
        competences: data.competences
          ? data.competences.split(',').map(s => s.trim()).filter(Boolean)
          : [],
      };
      const res = await authAPI.register(payload);
      login(res.data.user, res.data.token);
      navigate('/');
    } catch (err) {
      setError(err.response?.data?.message || "Erreur lors de l'inscription");
    } finally {
      setLoading(false);
    }
  };

  return (
    <Box sx={{ minHeight: '100vh', display: 'flex', alignItems: 'center', justifyContent: 'center', bgcolor: 'background.default', p: 2 }}>
      <Card sx={{ width: '100%', maxWidth: 480 }}>
        <CardContent sx={{ p: 4 }}>
          <Box sx={{ textAlign: 'center', mb: 3 }}>
            <WorkOutline sx={{ fontSize: 48, color: 'primary.main' }} />
            <Typography variant="h5" fontWeight={700} mt={1}>Créer un compte</Typography>
            <Typography color="text.secondary" variant="body2">Rejoignez GreenJob</Typography>
          </Box>

          {error && <Alert severity="error" sx={{ mb: 2 }}>{error}</Alert>}

          <Box component="form" onSubmit={handleSubmit(onSubmit)}>
            <Box sx={{ display: 'flex', gap: 1 }}>
              <TextField
                fullWidth label="Nom" margin="normal"
                {...register('nom', { required: 'Le nom est requis' })}
                error={!!errors.nom} helperText={errors.nom?.message}
              />
              <TextField
                fullWidth label="Prénom" margin="normal"
                {...register('prenom', { required: 'Le prénom est requis' })}
                error={!!errors.prenom} helperText={errors.prenom?.message}
              />
            </Box>

            <TextField
              fullWidth label="Email" type="email" margin="normal"
              {...register('email', { required: "L'email est requis" })}
              error={!!errors.email} helperText={errors.email?.message}
            />

            <TextField
              fullWidth label="Mot de passe" margin="normal"
              type={showPwd ? 'text' : 'password'}
              {...register('password', {
                required: 'Le mot de passe est requis',
                minLength: { value: 6, message: 'Minimum 6 caractères' },
              })}
              error={!!errors.password} helperText={errors.password?.message}
              InputProps={{
                endAdornment: (
                  <InputAdornment position="end">
                    <IconButton onClick={() => setShowPwd(p => !p)} edge="end">
                      {showPwd ? <VisibilityOff /> : <Visibility />}
                    </IconButton>
                  </InputAdornment>
                ),
              }}
            />

            <TextField
              fullWidth select label="Rôle" margin="normal"
              defaultValue="candidat"
              {...register('role', { required: 'Le rôle est requis' })}
              error={!!errors.role} helperText={errors.role?.message}
            >
              {ROLES.map(r => (
                <MenuItem key={r.value} value={r.value}>{r.label}</MenuItem>
              ))}
            </TextField>

            <TextField
              fullWidth label="Compétences (séparées par des virgules)" margin="normal"
              placeholder="JavaScript, Node.js, React..."
              {...register('competences')}
              helperText="Optionnel — vous pourrez les modifier dans votre profil"
            />

            <Button type="submit" fullWidth variant="contained" size="large" disabled={loading} sx={{ mt: 2 }}>
              {loading ? 'Création...' : "Créer mon compte"}
            </Button>
          </Box>

          <Divider sx={{ my: 3 }} />
          <Typography variant="body2" textAlign="center">
            Déjà un compte ?{' '}
            <Link to="/login" style={{ color: '#1976d2', fontWeight: 600, textDecoration: 'none' }}>
              Se connecter
            </Link>
          </Typography>
        </CardContent>
      </Card>
    </Box>
  );
}
