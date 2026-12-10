import React from 'react';
import { useNavigate } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import {
  Box, Grid, Card, CardContent, Typography, Button,
  LinearProgress, Divider, Stack, Chip,
} from '@mui/material';
import {
  PeopleOutlined, PersonOffOutlined, AdminPanelSettingsOutlined,
  WorkOutlined, SchoolOutlined, ManageAccountsOutlined,
  TrendingUpOutlined, ArrowForwardOutlined,
} from '@mui/icons-material';
import { usersAPI }  from '../../api/users';
import { offresAPI } from '../../api/offres';
import { formationsAPI } from '../../api/formations';
import { microprojetsAPI } from '../../api/microprojets';
import StatCard   from '../../components/StatCard';
import PageHeader from '../../components/PageHeader';

const ROLE_COLOR = { candidat: '#1976d2', recruteur: '#7c4dff', formateur: '#2e7d32', superadmin: '#d32f2f' };

export default function BackofficeDashboard() {
  const navigate = useNavigate();

  const { data: statsData }  = useQuery({ queryKey: ['backoffice-stats'],  queryFn: () => usersAPI.backofficeStats() });
  const { data: offresData } = useQuery({ queryKey: ['offres-admin'],      queryFn: () => offresAPI.getAll({ limit: 1 }) });
  const { data: formData }   = useQuery({ queryKey: ['formations-admin'],  queryFn: () => formationsAPI.getAll({ limit: 1 }) });
  const { data: projData }   = useQuery({ queryKey: ['microprojets-admin'],queryFn: () => microprojetsAPI.getAll({ limit: 1 }) });

  const stats = statsData?.data;

  return (
    <Box>
      <PageHeader title="Backoffice" subtitle="Vue d'ensemble de la plateforme" />

      {/* User stats */}
      <Grid container spacing={2} sx={{ mb: 3 }}>
        <Grid item xs={12} sm={6} md={3}>
          <StatCard title="Total utilisateurs" value={stats?.total} icon={<PeopleOutlined />} color="primary.main" />
        </Grid>
        <Grid item xs={12} sm={6} md={3}>
          <StatCard title="Comptes actifs"    value={stats?.active}   icon={<TrendingUpOutlined />} color="success.main" />
        </Grid>
        <Grid item xs={12} sm={6} md={3}>
          <StatCard title="Comptes inactifs"  value={stats?.inactive} icon={<PersonOffOutlined />}  color="error.main" />
        </Grid>
        <Grid item xs={12} sm={6} md={3}>
          <StatCard title="Offres publiées"   value={offresData?.data?.total} icon={<WorkOutlined />} color="secondary.main" />
        </Grid>
        <Grid item xs={12} sm={6} md={3}>
          <StatCard title="Formations"        value={formData?.data?.total}   icon={<SchoolOutlined />} color="warning.main" />
        </Grid>
        <Grid item xs={12} sm={6} md={3}>
          <StatCard title="MicroProjets"      value={projData?.data?.total}   icon={<TrendingUpOutlined />} color="info.main" />
        </Grid>
      </Grid>

      <Grid container spacing={3}>
        {/* Role breakdown */}
        <Grid item xs={12} md={6}>
          <Card>
            <CardContent>
              <Typography variant="h6" fontWeight={600} gutterBottom>Répartition par rôle</Typography>
              {stats?.byRole ? (
                <Stack spacing={2} mt={1}>
                  {Object.entries(stats.byRole).map(([role, count]) => {
                    const pct = stats.total > 0 ? Math.round((count / stats.total) * 100) : 0;
                    return (
                      <Box key={role}>
                        <Box sx={{ display: 'flex', justifyContent: 'space-between', mb: 0.5 }}>
                          <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                            <Box sx={{ width: 10, height: 10, borderRadius: '50%', bgcolor: ROLE_COLOR[role] || 'grey.400' }} />
                            <Typography variant="body2" textTransform="capitalize">{role}</Typography>
                          </Box>
                          <Typography variant="body2" fontWeight={600}>{count} ({pct}%)</Typography>
                        </Box>
                        <LinearProgress
                          variant="determinate" value={pct}
                          sx={{ height: 6, borderRadius: 3, bgcolor: 'grey.100',
                            '& .MuiLinearProgress-bar': { bgcolor: ROLE_COLOR[role] || 'grey.400' } }}
                        />
                      </Box>
                    );
                  })}
                </Stack>
              ) : (
                <Typography color="text.secondary" variant="body2">Chargement...</Typography>
              )}
            </CardContent>
          </Card>
        </Grid>

        {/* Quick actions */}
        <Grid item xs={12} md={6}>
          <Card>
            <CardContent>
              <Typography variant="h6" fontWeight={600} gutterBottom>Actions rapides</Typography>
              <Stack spacing={1.5} mt={1}>
                {[
                  { label: 'Gérer les utilisateurs',   icon: <ManageAccountsOutlined />,      path: '/backoffice/users',  color: 'primary' },
                  { label: 'Voir toutes les offres',   icon: <WorkOutlined />,                path: '/offres',            color: 'secondary' },
                  { label: 'Voir toutes les formations',icon: <SchoolOutlined />,             path: '/formations',        color: 'success' },
                  { label: 'Voir tous les projets',    icon: <TrendingUpOutlined />,          path: '/microprojets',      color: 'warning' },
                ].map((a) => (
                  <Button
                    key={a.path} fullWidth variant="outlined" color={a.color}
                    startIcon={a.icon} endIcon={<ArrowForwardOutlined />}
                    onClick={() => navigate(a.path)}
                    sx={{ justifyContent: 'flex-start' }}
                  >
                    {a.label}
                  </Button>
                ))}
              </Stack>
            </CardContent>
          </Card>
        </Grid>

        {/* Platform health */}
        <Grid item xs={12}>
          <Card>
            <CardContent>
              <Typography variant="h6" fontWeight={600} gutterBottom>Santé de la plateforme</Typography>
              <Grid container spacing={2}>
                {[
                  { label: 'Taux d\'activation',     value: stats ? `${Math.round((stats.active / stats.total) * 100) || 0}%` : '—', color: 'success.main' },
                  { label: 'Comptes désactivés',     value: stats?.inactive || 0,                     color: 'error.main' },
                  { label: 'Ratio candidats',        value: stats ? `${Math.round(((stats.byRole?.candidat || 0) / stats.total) * 100) || 0}%` : '—', color: 'primary.main' },
                  { label: 'Ratio recruteurs',       value: stats ? `${Math.round(((stats.byRole?.recruteur || 0) / stats.total) * 100) || 0}%` : '—', color: 'secondary.main' },
                ].map((m) => (
                  <Grid item xs={6} sm={3} key={m.label}>
                    <Box sx={{ textAlign: 'center', p: 2, border: '1px solid #e0e0e0', borderRadius: 2 }}>
                      <Typography variant="h4" fontWeight={700} color={m.color}>{m.value}</Typography>
                      <Typography variant="caption" color="text.secondary">{m.label}</Typography>
                    </Box>
                  </Grid>
                ))}
              </Grid>
            </CardContent>
          </Card>
        </Grid>
      </Grid>
    </Box>
  );
}
