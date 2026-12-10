import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import {
  Box, Card, CardContent, TextField, Button, Typography,
  Alert, InputAdornment, IconButton, Divider,
} from '@mui/material';
import { Visibility, VisibilityOff, WorkOutline } from '@mui/icons-material';
import { authAPI } from '../../api/auth';
import { useAuth } from '../../contexts/AuthContext';

export default function Login() {
  const { login } = useAuth();
  const navigate  = useNavigate();
  const [showPwd, setShowPwd] = useState(false);
  const [error,   setError]   = useState('');
  const [loading, setLoading] = useState(false);

  const { register, handleSubmit, formState: { errors } } = useForm();

  const onSubmit = async (data) => {
    setLoading(true);
    setError('');
    try {
      const res = await authAPI.login(data);
      login(res.data.user, res.data.token);
      navigate('/');
    } catch (err) {
      setError(err.response?.data?.message || 'Erreur de connexion');
    } finally {
      setLoading(false);
    }
  };

  return (
    <Box sx={{ minHeight: '100vh', display: 'flex', alignItems: 'center', justifyContent: 'center', bgcolor: 'background.default', p: 2 }}>
      <Card sx={{ width: '100%', maxWidth: 420 }}>
        <CardContent sx={{ p: 4 }}>
          <Box sx={{ textAlign: 'center', mb: 3 }}>
            <WorkOutline sx={{ fontSize: 48, color: 'primary.main' }} />
            <Typography variant="h5" fontWeight={700} mt={1}>GreenJob</Typography>
            <Typography color="text.secondary" variant="body2">Connectez-vous à votre compte</Typography>
          </Box>

          {error && <Alert severity="error" sx={{ mb: 2 }}>{error}</Alert>}

          <Box component="form" onSubmit={handleSubmit(onSubmit)}>
            <TextField
              fullWidth label="Email" type="email" margin="normal"
              {...register('email', { required: "L'email est requis" })}
              error={!!errors.email} helperText={errors.email?.message}
            />
            <TextField
              fullWidth label="Mot de passe" margin="normal"
              type={showPwd ? 'text' : 'password'}
              {...register('password', { required: 'Le mot de passe est requis' })}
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

            <Box sx={{ textAlign: 'right', mt: 0.5, mb: 2 }}>
              <Link to="/forgot-password" style={{ fontSize: 13, color: '#1976d2', textDecoration: 'none' }}>
                Mot de passe oublié ?
              </Link>
            </Box>

            <Button type="submit" fullWidth variant="contained" size="large" disabled={loading}>
              {loading ? 'Connexion...' : 'Se connecter'}
            </Button>
          </Box>

          <Divider sx={{ my: 3 }} />
          <Typography variant="body2" textAlign="center">
            Pas encore de compte ?{' '}
            <Link to="/register" style={{ color: '#1976d2', fontWeight: 600, textDecoration: 'none' }}>
              S'inscrire
            </Link>
          </Typography>
        </CardContent>
      </Card>
    </Box>
  );
}
