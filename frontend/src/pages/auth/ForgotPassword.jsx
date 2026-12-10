import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import {
  Box, Card, CardContent, TextField, Button,
  Typography, Alert, Collapse,
} from '@mui/material';
import { LockReset, WorkOutline } from '@mui/icons-material';
import { authAPI } from '../../api/auth';

export default function ForgotPassword() {
  const [sent,    setSent]    = useState(false);
  const [token,   setToken]   = useState('');
  const [error,   setError]   = useState('');
  const [loading, setLoading] = useState(false);

  const { register, handleSubmit, formState: { errors } } = useForm();

  const onSubmit = async (data) => {
    setLoading(true);
    setError('');
    try {
      const res = await authAPI.forgotPassword(data);
      setSent(true);
      // Dev mode: backend returns token directly
      if (res.data.resetToken) setToken(res.data.resetToken);
    } catch (err) {
      setError(err.response?.data?.message || 'Erreur serveur');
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
            <Typography variant="h5" fontWeight={700} mt={1}>Mot de passe oublié</Typography>
            <Typography color="text.secondary" variant="body2">
              Entrez votre email pour recevoir un lien de réinitialisation
            </Typography>
          </Box>

          {error && <Alert severity="error" sx={{ mb: 2 }}>{error}</Alert>}

          <Collapse in={sent}>
            <Alert severity="success" sx={{ mb: 2 }}>
              Lien de réinitialisation envoyé.
              {token && (
                <Box mt={1}>
                  <Typography variant="body2" fontWeight={600}>Token (dev mode):</Typography>
                  <Typography variant="body2" sx={{ wordBreak: 'break-all', fontFamily: 'monospace', fontSize: 11, bgcolor: '#f5f5f5', p: 1, borderRadius: 1 }}>
                    {token}
                  </Typography>
                  <Link to={`/reset-password?token=${token}`} style={{ fontSize: 13, color: '#1976d2' }}>
                    → Réinitialiser maintenant
                  </Link>
                </Box>
              )}
            </Alert>
          </Collapse>

          <Collapse in={!sent}>
            <Box component="form" onSubmit={handleSubmit(onSubmit)}>
              <TextField
                fullWidth label="Email" type="email" margin="normal"
                {...register('email', { required: "L'email est requis" })}
                error={!!errors.email} helperText={errors.email?.message}
              />
              <Button type="submit" fullWidth variant="contained" size="large" disabled={loading} sx={{ mt: 2 }}>
                {loading ? 'Envoi...' : 'Envoyer le lien'}
              </Button>
            </Box>
          </Collapse>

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
