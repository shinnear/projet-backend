import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import {
  Grid, Card, CardContent, CardActions, Typography, Box, Button,
  TextField, MenuItem, InputAdornment, Chip, Pagination, Skeleton, Avatar,
} from '@mui/material';
import {
  SearchOutlined, AddOutlined, SchoolOutlined,
  TimerOutlined, PeopleOutlined,
} from '@mui/icons-material';
import { formationsAPI } from '../../api/formations';
import { useAuth } from '../../contexts/AuthContext';
import PageHeader from '../../components/PageHeader';
import EmptyState from '../../components/EmptyState';
import StatusChip from '../../components/StatusChip';

const NIVEAUX  = ['', 'débutant', 'intermédiaire', 'avancé'];
const STATUTS  = ['', 'active', 'archivée'];

const NIVEAU_COLOR = { débutant: 'success', intermédiaire: 'warning', avancé: 'error' };

export default function FormationsList() {
  const { isFormateur, isSuperadmin } = useAuth();
  const navigate = useNavigate();

  const [search,      setSearch]      = useState('');
  const [searchInput, setSearchInput] = useState('');
  const [niveau,      setNiveau]      = useState('');
  const [statut,      setStatut]      = useState('active');
  const [page,        setPage]        = useState(1);

  const { data, isLoading } = useQuery({
    queryKey: ['formations', search, niveau, statut, page],
    queryFn: () => formationsAPI.getAll({
      niveau: niveau || undefined,
      statut: statut || undefined,
      page, limit: 9,
    }),
  });

  const formations = data?.data?.formations || [];
  const totalPages = data?.data?.pages || 1;
  const total      = data?.data?.total || 0;

  const handleSearch = (e) => { e.preventDefault(); setSearch(searchInput); setPage(1); };

  return (
    <Box>
      <PageHeader
        title="Formations"
        subtitle={`${total} formation(s) disponible(s)`}
        action={(isFormateur || isSuperadmin) ? { label: 'Créer une formation', icon: <AddOutlined />, onClick: () => navigate('/formations/new') } : null}
      />

      {/* Filters */}
      <Card sx={{ mb: 3 }}>
        <CardContent>
          <Box component="form" onSubmit={handleSearch} sx={{ display: 'flex', gap: 2, flexWrap: 'wrap', alignItems: 'center' }}>
            <TextField
              size="small" placeholder="Rechercher..." value={searchInput}
              onChange={(e) => setSearchInput(e.target.value)}
              InputProps={{ startAdornment: <InputAdornment position="start"><SearchOutlined fontSize="small" /></InputAdornment> }}
              sx={{ flex: 1, minWidth: 200 }}
            />
            <TextField select size="small" label="Niveau" value={niveau} onChange={(e) => { setNiveau(e.target.value); setPage(1); }} sx={{ minWidth: 150 }}>
              {NIVEAUX.map(n => <MenuItem key={n} value={n}>{n || 'Tous niveaux'}</MenuItem>)}
            </TextField>
            <TextField select size="small" label="Statut" value={statut} onChange={(e) => { setStatut(e.target.value); setPage(1); }} sx={{ minWidth: 120 }}>
              {STATUTS.map(s => <MenuItem key={s} value={s}>{s || 'Tous'}</MenuItem>)}
            </TextField>
            <Button type="submit" variant="contained" size="small">Rechercher</Button>
            <Button size="small" onClick={() => { setSearch(''); setSearchInput(''); setNiveau(''); setStatut('active'); setPage(1); }}>
              Réinitialiser
            </Button>
          </Box>
        </CardContent>
      </Card>

      {isLoading ? (
        <Grid container spacing={2}>
          {[...Array(6)].map((_, i) => <Grid item xs={12} sm={6} md={4} key={i}><Skeleton variant="rounded" height={220} /></Grid>)}
        </Grid>
      ) : formations.length === 0 ? (
        <EmptyState
          title="Aucune formation trouvée"
          action={(isFormateur || isSuperadmin) ? { label: 'Créer une formation', onClick: () => navigate('/formations/new') } : null}
        />
      ) : (
        <Grid container spacing={2}>
          {formations.map((f) => (
            <Grid item xs={12} sm={6} md={4} key={f._id}>
              <Card sx={{ height: '100%', display: 'flex', flexDirection: 'column', '&:hover': { boxShadow: 4 }, transition: 'box-shadow 0.2s' }}>
                <CardContent sx={{ flex: 1 }}>
                  <Box sx={{ display: 'flex', justifyContent: 'space-between', mb: 1.5 }}>
                    <Avatar sx={{ bgcolor: 'secondary.main', width: 40, height: 40 }}>
                      <SchoolOutlined fontSize="small" />
                    </Avatar>
                    <StatusChip status={f.statut} />
                  </Box>

                  <Typography variant="h6" fontWeight={600} gutterBottom sx={{ fontSize: 15 }}>{f.titre}</Typography>

                  {f.niveau && (
                    <Chip label={f.niveau} color={NIVEAU_COLOR[f.niveau] || 'default'} size="small" sx={{ mb: 1 }} />
                  )}

                  <Typography variant="body2" color="text.secondary" sx={{ mb: 1.5, display: '-webkit-box', WebkitLineClamp: 2, WebkitBoxOrient: 'vertical', overflow: 'hidden' }}>
                    {f.description}
                  </Typography>

                  <Box sx={{ display: 'flex', gap: 2 }}>
                    {f.duree && (
                      <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.5 }}>
                        <TimerOutlined sx={{ fontSize: 14, color: 'text.secondary' }} />
                        <Typography variant="caption" color="text.secondary">{f.duree}</Typography>
                      </Box>
                    )}
                    <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.5 }}>
                      <PeopleOutlined sx={{ fontSize: 14, color: 'text.secondary' }} />
                      <Typography variant="caption" color="text.secondary">{f.inscrits?.length || 0} inscrit(s)</Typography>
                    </Box>
                  </Box>

                  {f.categorie && (
                    <Chip label={f.categorie} size="small" variant="outlined" sx={{ mt: 1, fontSize: 11 }} />
                  )}
                </CardContent>
                <CardActions sx={{ px: 2, pb: 2, pt: 0 }}>
                  <Button size="small" variant="outlined" fullWidth onClick={() => navigate(`/formations/${f._id}`)}>
                    Voir la formation
                  </Button>
                </CardActions>
              </Card>
            </Grid>
          ))}
        </Grid>
      )}

      {totalPages > 1 && (
        <Box sx={{ display: 'flex', justifyContent: 'center', mt: 4 }}>
          <Pagination count={totalPages} page={page} onChange={(_, v) => setPage(v)} color="primary" />
        </Box>
      )}
    </Box>
  );
}
