import React, { useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import {
  Box, Card, CardContent, TextField, Button,
  Typography, Alert, InputAdornment, IconButton,
} from '@mui/material';
import { LockReset, Visibility, VisibilityOff } from '@mui/icons-material';
import { authAPI } from '../../api/auth';
import { useAuth } from '../../contexts/AuthContext';

export default function ResetPassword() {
  const { login }       = useAuth();
  const navigate        = useNavigate();
  const [searchParams]  = useSearchParams();
  const [showPwd, setShowPwd] = useState(false);
  const [error,   setError]   = useState('');
  const [loading, setLoading] = useState(false);

  const { register, handleSubmit, formState: { errors } } = useForm({
    defaultValues: { token: searchParams.get('token') || '' },
  });

  const onSubmit = async (data) => {
    setLoading(true);
    setError('');
    try {
      const res = await authAPI.resetPassword(data);
      // Backend returns a new JWT after reset
      if (res.data.token) {
        login({ ...JSON.parse(localStorage.getItem('user') || '{}') }, res.data.token);
      }
      navigate('/login', { state: { message: 'Mot de passe réinitialisé. Connectez-vous.' } });
    } catch (err) {
      setError(err.response?.data?.message || 'Token invalide ou expiré');
    } finally {
      setLoading(false);
    }
  };

  return (
    <Box sx={{ minHeight: '100vh', display: 'flex', alignItems: 'center', justifyContent: 'center', bgcolor: 'background.default', p: 2 }}>
      <Card sx={{ width: '100%', maxWidth: 420 }}>
        <CardContent sx={{ p: 4 }}>
          <Box sx={{ textAlign: 'center', mb: 3 }}>
            <LockReset sx={{ fontSize: 48, color: 'primary.main' }} />
            <Typography variant="h5" fontWeight={700} mt={1}>Nouveau mot de passe</Typography>
          </Box>

          {error && <Alert severity="error" sx={{ mb: 2 }}>{error}</Alert>}

          <Box component="form" onSubmit={handleSubmit(onSubmit)}>
            <TextField
              fullWidth label="Token de réinitialisation" margin="normal"
              {...register('token', { required: 'Le token est requis' })}
              error={!!errors.token} helperText={errors.token?.message}
            />
            <TextField
              fullWidth label="Nouveau mot de passe" margin="normal"
              type={showPwd ? 'text' : 'password'}
              {...register('newPassword', {
                required: 'Le mot de passe est requis',
                minLength: { value: 6, message: 'Minimum 6 caractères' },
              })}
              error={!!errors.newPassword} helperText={errors.newPassword?.message}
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
            <Button type="submit" fullWidth variant="contained" size="large" disabled={loading} sx={{ mt: 2 }}>
              {loading ? 'Réinitialisation...' : 'Réinitialiser le mot de passe'}
            </Button>
          </Box>

          <Box textAlign="center" mt={2}>
            <Link to="/login" style={{ fontSize: 13, color: '#1976d2', textDecoration: 'none' }}>
              ← Retour à la connexion
            </Link>
          </Box>
        </CardContent>
      </Card>
    </Box>
  );
}
