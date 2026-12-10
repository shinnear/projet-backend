import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import {
  Grid, Card, CardContent, CardActions, Typography, Box, Button,
  TextField, MenuItem, InputAdornment, Chip, Pagination, Skeleton,
  IconButton, Tooltip,
} from '@mui/material';
import {
  SearchOutlined, AddOutlined, LocationOnOutlined,
  BusinessCenterOutlined, AttachMoneyOutlined, EditOutlined, DeleteOutlined,
} from '@mui/icons-material';
import { offresAPI } from '../../api/offres';
import { useAuth } from '../../contexts/AuthContext';
import PageHeader from '../../components/PageHeader';
import EmptyState from '../../components/EmptyState';
import StatusChip from '../../components/StatusChip';

const CONTRACT_TYPES = ['', 'CDI', 'CDD', 'stage', 'freelance'];
const STATUTS        = ['', 'active', 'fermée'];

export default function OffresList() {
  const { isRecruteur, isSuperadmin, user } = useAuth();
  const navigate = useNavigate();

  const [search,       setSearch]       = useState('');
  const [typeContrat,  setTypeContrat]  = useState('');
  const [statut,       setStatut]       = useState('active');
  const [page,         setPage]         = useState(1);
  const [searchInput,  setSearchInput]  = useState('');

  const { data, isLoading } = useQuery({
    queryKey: ['offres', search, typeContrat, statut, page],
    queryFn: () => offresAPI.getAll({ search, typeContrat: typeContrat || undefined, statut: statut || undefined, page, limit: 9 }),
  });

  const offres     = data?.data?.offres || [];
  const totalPages = data?.data?.pages  || 1;
  const total      = data?.data?.total  || 0;

  const handleSearch = (e) => {
    e.preventDefault();
    setSearch(searchInput);
    setPage(1);
  };

  return (
    <Box>
      <PageHeader
        title="Offres d'emploi"
        subtitle={`${total} offre(s) trouvée(s)`}
        action={isRecruteur ? { label: 'Publier une offre', icon: <AddOutlined />, onClick: () => navigate('/offres/new') } : null}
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
            <TextField select size="small" label="Contrat" value={typeContrat} onChange={(e) => { setTypeContrat(e.target.value); setPage(1); }} sx={{ minWidth: 130 }}>
              {CONTRACT_TYPES.map(t => <MenuItem key={t} value={t}>{t || 'Tous'}</MenuItem>)}
            </TextField>
            <TextField select size="small" label="Statut" value={statut} onChange={(e) => { setStatut(e.target.value); setPage(1); }} sx={{ minWidth: 120 }}>
              {STATUTS.map(s => <MenuItem key={s} value={s}>{s || 'Tous'}</MenuItem>)}
            </TextField>
            <Button type="submit" variant="contained" size="small">Rechercher</Button>
            <Button size="small" onClick={() => { setSearch(''); setSearchInput(''); setTypeContrat(''); setStatut('active'); setPage(1); }}>
              Réinitialiser
            </Button>
          </Box>
        </CardContent>
      </Card>

      {/* Grid */}
      {isLoading ? (
        <Grid container spacing={2}>
          {[...Array(6)].map((_, i) => (
            <Grid item xs={12} sm={6} md={4} key={i}>
              <Skeleton variant="rounded" height={200} />
            </Grid>
          ))}
        </Grid>
      ) : offres.length === 0 ? (
        <EmptyState
          title="Aucune offre trouvée"
          subtitle="Modifiez vos filtres ou revenez plus tard"
          action={isRecruteur ? { label: 'Publier une offre', onClick: () => navigate('/offres/new') } : null}
        />
      ) : (
        <Grid container spacing={2}>
          {offres.map((offre) => (
            <Grid item xs={12} sm={6} md={4} key={offre._id}>
              <Card sx={{ height: '100%', display: 'flex', flexDirection: 'column', '&:hover': { boxShadow: 4 }, transition: 'box-shadow 0.2s' }}>
                <CardContent sx={{ flex: 1 }}>
                  <Box sx={{ display: 'flex', justifyContent: 'space-between', mb: 1 }}>
                    <StatusChip status={offre.statut} />
                    <Chip label={offre.typeContrat} size="small" variant="outlined" />
                  </Box>
                  <Typography variant="h6" fontWeight={600} gutterBottom sx={{ fontSize: 15 }}>{offre.titre}</Typography>
                  <Typography variant="body2" color="text.secondary" sx={{ mb: 1.5, display: '-webkit-box', WebkitLineClamp: 2, WebkitBoxOrient: 'vertical', overflow: 'hidden' }}>
                    {offre.description}
                  </Typography>

                  {offre.localisation && (
                    <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.5, mb: 0.5 }}>
                      <LocationOnOutlined sx={{ fontSize: 14, color: 'text.secondary' }} />
                      <Typography variant="caption" color="text.secondary">{offre.localisation}</Typography>
                    </Box>
                  )}
                  {offre.salaire && (
                    <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.5, mb: 1 }}>
                      <AttachMoneyOutlined sx={{ fontSize: 14, color: 'text.secondary' }} />
                      <Typography variant="caption" color="text.secondary">{offre.salaire.toLocaleString()} €/an</Typography>
                    </Box>
                  )}

                  {offre.competencesRequises?.length > 0 && (
                    <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 0.5 }}>
                      {offre.competencesRequises.slice(0, 3).map(c => (
                        <Chip key={c} label={c} size="small" sx={{ fontSize: 11 }} />
                      ))}
                      {offre.competencesRequises.length > 3 && (
                        <Chip label={`+${offre.competencesRequises.length - 3}`} size="small" variant="outlined" sx={{ fontSize: 11 }} />
                      )}
                    </Box>
                  )}
                </CardContent>

                <CardActions sx={{ px: 2, pb: 2, pt: 0, justifyContent: 'space-between' }}>
                  <Button size="small" variant="outlined" onClick={() => navigate(`/offres/${offre._id}`)}>
                    Voir détail
                  </Button>
                  {(isRecruteur && offre.recruteurId === user?.id) || isSuperadmin ? (
                    <Box>
                      <Tooltip title="Modifier">
                        <IconButton size="small" onClick={() => navigate(`/offres/${offre._id}/edit`)}><EditOutlined fontSize="small" /></IconButton>
                      </Tooltip>
                    </Box>
                  ) : null}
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
