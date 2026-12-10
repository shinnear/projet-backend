import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import {
  Box, Grid, Card, CardContent, CardActions, Typography, Button,
  TextField, MenuItem, InputAdornment, Chip, Pagination, Skeleton,
  Avatar, Tabs, Tab, Divider,
} from '@mui/material';
import {
  SearchOutlined, AddOutlined, PeopleOutlined,
  AttachMoneyOutlined, RocketLaunchOutlined,
} from '@mui/icons-material';
import { microprojetsAPI } from '../../api/microprojets';
import { useAuth } from '../../contexts/AuthContext';
import PageHeader  from '../../components/PageHeader';
import EmptyState  from '../../components/EmptyState';
import StatusChip  from '../../components/StatusChip';

const STATUTS = ['', 'ouvert', 'en_cours', 'terminé'];

export default function MicroProjetsList() {
  const { user } = useAuth();
  const navigate  = useNavigate();

  const [searchInput, setSearchInput] = useState('');
  const [statut,      setStatut]      = useState('ouvert');
  const [domaineId,   setDomaineId]   = useState('');
  const [page,        setPage]        = useState(1);
  const [domainTab,   setDomainTab]   = useState(0);

  // Load domaines for tabs
  const { data: domainesData } = useQuery({
    queryKey: ['domaines'],
    queryFn:  () => microprojetsAPI.getDomaines(),
  });
  const domaines = domainesData?.data?.domaines || [];

  const { data, isLoading } = useQuery({
    queryKey: ['microprojets', domaineId, statut, page],
    queryFn:  () => microprojetsAPI.getAll({
      domaineId: domaineId || undefined,
      statut:    statut    || undefined,
      page, limit: 9,
    }),
  });

  const projets    = data?.data?.projets || [];
  const totalPages = data?.data?.pages   || 1;
  const total      = data?.data?.total   || 0;

  const handleDomainTab = (_, newVal) => {
    setDomainTab(newVal);
    setDomaineId(newVal === 0 ? '' : domaines[newVal - 1]?._id || '');
    setPage(1);
  };

  return (
    <Box>
      <PageHeader
        title="MicroProjets"
        subtitle={`${total} projet(s) trouvé(s)`}
        action={{ label: 'Créer un projet', icon: <AddOutlined />, onClick: () => navigate('/microprojets/new') }}
      />

      {/* Domain tabs */}
      {domaines.length > 0 && (
        <Card sx={{ mb: 2 }}>
          <Tabs
            value={domainTab} onChange={handleDomainTab} variant="scrollable"
            scrollButtons="auto" sx={{ px: 2 }}
          >
            <Tab label="Tous les domaines" />
            {domaines.map((d) => (
              <Tab key={d._id} label={`${d.icone || ''} ${d.nom}`} />
            ))}
          </Tabs>
        </Card>
      )}

      {/* Filters */}
      <Card sx={{ mb: 3 }}>
        <CardContent>
          <Box sx={{ display: 'flex', gap: 2, flexWrap: 'wrap', alignItems: 'center' }}>
            <TextField
              size="small" placeholder="Rechercher un projet..." value={searchInput}
              onChange={(e) => setSearchInput(e.target.value)}
              InputProps={{ startAdornment: <InputAdornment position="start"><SearchOutlined fontSize="small" /></InputAdornment> }}
              sx={{ flex: 1, minWidth: 200 }}
            />
            <TextField
              select size="small" label="Statut" value={statut}
              onChange={(e) => { setStatut(e.target.value); setPage(1); }} sx={{ minWidth: 140 }}
            >
              {STATUTS.map(s => <MenuItem key={s} value={s}>{s || 'Tous'}</MenuItem>)}
            </TextField>
            <Button size="small" onClick={() => { setStatut('ouvert'); setDomaineId(''); setDomainTab(0); setPage(1); }}>
              Réinitialiser
            </Button>
          </Box>
        </CardContent>
      </Card>

      {isLoading ? (
        <Grid container spacing={2}>
          {[...Array(6)].map((_, i) => <Grid item xs={12} sm={6} md={4} key={i}><Skeleton variant="rounded" height={200} /></Grid>)}
        </Grid>
      ) : projets.length === 0 ? (
        <EmptyState
          title="Aucun projet trouvé"
          subtitle="Soyez le premier à créer un microprojet dans ce domaine"
          action={{ label: 'Créer un projet', onClick: () => navigate('/microprojets/new') }}
        />
      ) : (
        <Grid container spacing={2}>
          {projets.map((p) => {
            const isParticipant = p.participants?.includes(user?.id);
            const isOwner       = p.proprietaireId === user?.id;
            return (
              <Grid item xs={12} sm={6} md={4} key={p._id}>
                <Card sx={{ height: '100%', display: 'flex', flexDirection: 'column', '&:hover': { boxShadow: 4 }, transition: 'box-shadow 0.2s' }}>
                  <CardContent sx={{ flex: 1 }}>
                    <Box sx={{ display: 'flex', justifyContent: 'space-between', mb: 1.5 }}>
                      <Chip
                        label={`${p.domaineId?.icone || '📁'} ${p.domaineId?.nom || 'Domaine'}`}
                        size="small" variant="outlined"
                      />
                      <StatusChip status={p.statut} />
                    </Box>

                    <Typography variant="h6" fontWeight={600} gutterBottom sx={{ fontSize: 15 }}>{p.titre}</Typography>
                    <Typography variant="body2" color="text.secondary" sx={{ mb: 1.5, display: '-webkit-box', WebkitLineClamp: 2, WebkitBoxOrient: 'vertical', overflow: 'hidden' }}>
                      {p.description}
                    </Typography>

                    <Box sx={{ display: 'flex', gap: 2 }}>
                      <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.5 }}>
                        <PeopleOutlined sx={{ fontSize: 14, color: 'text.secondary' }} />
                        <Typography variant="caption" color="text.secondary">{p.participants?.length || 0} participant(s)</Typography>
                      </Box>
                      {p.budget && (
                        <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.5 }}>
                          <AttachMoneyOutlined sx={{ fontSize: 14, color: 'text.secondary' }} />
                          <Typography variant="caption" color="text.secondary">{p.budget.toLocaleString()} €</Typography>
                        </Box>
                      )}
                    </Box>

                    {p.competencesRequises?.length > 0 && (
                      <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 0.5, mt: 1 }}>
                        {p.competencesRequises.slice(0, 3).map(c => (
                          <Chip key={c} label={c} size="small" sx={{ fontSize: 11 }} />
                        ))}
                        {p.competencesRequises.length > 3 && (
                          <Chip label={`+${p.competencesRequises.length - 3}`} size="small" variant="outlined" sx={{ fontSize: 11 }} />
                        )}
                      </Box>
                    )}

                    {(isOwner || isParticipant) && (
                      <Box sx={{ mt: 1 }}>
                        {isOwner     && <Chip label="Propriétaire" color="primary" size="small" sx={{ mr: 0.5 }} />}
                        {isParticipant && !isOwner && <Chip label="Participant" color="success" size="small" />}
                      </Box>
                    )}
                  </CardContent>

                  <CardActions sx={{ px: 2, pb: 2, pt: 0 }}>
                    <Button size="small" variant="outlined" fullWidth onClick={() => navigate(`/microprojets/${p._id}`)}>
                      Voir le projet
                    </Button>
                  </CardActions>
                </Card>
              </Grid>
            );
          })}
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
