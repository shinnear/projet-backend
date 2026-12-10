import React from 'react';
import { useNavigate } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import {
  Grid, Card, CardContent, Typography, Box, Button,
  List, ListItem, ListItemText, Divider, CircularProgress, Chip, Avatar,
} from '@mui/material';
import {
  BusinessCenterOutlined, SchoolOutlined, RocketLaunchOutlined,
  AssignmentOutlined, AddOutlined, ArrowForwardOutlined, TrendingUpOutlined,
} from '@mui/icons-material';
import { useAuth } from '../../contexts/AuthContext';
import { offresAPI }      from '../../api/offres';
import { formationsAPI }  from '../../api/formations';
import { microprojetsAPI } from '../../api/microprojets';
import { candidaturesAPI } from '../../api/candidatures';
import { usersAPI }        from '../../api/users';
import StatCard   from '../../components/StatCard';
import StatusChip from '../../components/StatusChip';

const GREET = () => {
  const h = new Date().getHours();
  if (h < 12) return 'Bonjour';
  if (h < 18) return 'Bon après-midi';
  return 'Bonsoir';
};

export default function Dashboard() {
  const { user, role, isCandidat, isRecruteur, isFormateur, isSuperadmin } = useAuth();
  const navigate = useNavigate();

  const { data: offresData }      = useQuery({ queryKey: ['offres-dash'],      queryFn: () => offresAPI.getAll({ limit: 5, statut: 'active' }) });
  const { data: formationsData }  = useQuery({ queryKey: ['formations-dash'],  queryFn: () => formationsAPI.getAll({ limit: 5, statut: 'active' }) });
  const { data: microprojetsData }= useQuery({ queryKey: ['microprojets-dash'],queryFn: () => microprojetsAPI.getAll({ limit: 5, statut: 'ouvert' }) });
  const { data: statsData }       = useQuery({ queryKey: ['backoffice-stats'], queryFn: () => usersAPI.backofficeStats(), enabled: isSuperadmin });
  const { data: candidaturesData }= useQuery({ queryKey: ['candidatures-dash'], queryFn: () => candidaturesAPI.getByCandidat(user?.id), enabled: isCandidat && !!user?.id });
  const { data: mesCandidaturesR }= useQuery({ queryKey: ['mes-offres-candidatures'], queryFn: () => offresAPI.getAll({ recruteurId: user?.id, limit: 5 }), enabled: isRecruteur && !!user?.id });

  const offres       = offresData?.data?.offres || [];
  const formations   = formationsData?.data?.formations || [];
  const microprojets = microprojetsData?.data?.projets || [];
  const stats        = statsData?.data;
  const candidatures = candidaturesData?.data?.candidatures || [];
  const mesOffres    = mesCandidaturesR?.data?.offres || [];

  return (
    <Box>
      {/* Greeting */}
      <Box sx={{ mb: 4 }}>
        <Typography variant="h4" fontWeight={700}>
          {GREET()}, {user?.prenom} 👋
        </Typography>
        <Typography color="text.secondary">
          Voici un aperçu de votre activité sur GreenJob.
        </Typography>
      </Box>

      {/* Superadmin stats */}
      {isSuperadmin && stats && (
        <Grid container spacing={2} sx={{ mb: 4 }}>
          <Grid item xs={12} sm={6} md={3}>
            <StatCard title="Total utilisateurs" value={stats.total} icon={<TrendingUpOutlined />} color="primary.main" />
          </Grid>
          <Grid item xs={12} sm={6} md={3}>
            <StatCard title="Comptes actifs"    value={stats.active}   icon={<TrendingUpOutlined />} color="success.main" />
          </Grid>
          <Grid item xs={12} sm={6} md={3}>
            <StatCard title="Comptes inactifs"  value={stats.inactive} icon={<TrendingUpOutlined />} color="error.main" />
          </Grid>
          <Grid item xs={12} sm={6} md={3}>
            <StatCard title="Candidats"         value={stats.byRole?.candidat || 0} icon={<TrendingUpOutlined />} color="secondary.main" />
          </Grid>
        </Grid>
      )}

      {/* Quick stats */}
      <Grid container spacing={2} sx={{ mb: 4 }}>
        <Grid item xs={12} sm={6} md={3}>
          <StatCard
            title="Offres actives"
            value={offresData?.data?.total}
            icon={<BusinessCenterOutlined />}
            color="primary.main"
            subtitle="Cliquez pour voir toutes les offres"
          />
        </Grid>
        <Grid item xs={12} sm={6} md={3}>
          <StatCard
            title="Formations"
            value={formationsData?.data?.total}
            icon={<SchoolOutlined />}
            color="secondary.main"
          />
        </Grid>
        <Grid item xs={12} sm={6} md={3}>
          <StatCard
            title="MicroProjets ouverts"
            value={microprojetsData?.data?.total}
            icon={<RocketLaunchOutlined />}
            color="success.main"
          />
        </Grid>
        {isCandidat && (
          <Grid item xs={12} sm={6} md={3}>
            <StatCard
              title="Mes candidatures"
              value={candidaturesData?.data?.total}
              icon={<AssignmentOutlined />}
              color="warning.main"
            />
          </Grid>
        )}
      </Grid>

      <Grid container spacing={3}>
        {/* Recent offres */}
        <Grid item xs={12} md={6}>
          <Card>
            <CardContent>
              <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 2 }}>
                <Typography variant="h6" fontWeight={600}>Offres récentes</Typography>
                <Button size="small" endIcon={<ArrowForwardOutlined />} onClick={() => navigate('/offres')}>Voir tout</Button>
              </Box>
              {offres.length === 0 ? (
                <Typography color="text.secondary" variant="body2">Aucune offre disponible</Typography>
              ) : (
                <List dense disablePadding>
                  {offres.map((o, i) => (
                    <React.Fragment key={o._id}>
                      {i > 0 && <Divider />}
                      <ListItem disablePadding sx={{ py: 1, cursor: 'pointer' }} onClick={() => navigate(`/offres/${o._id}`)}>
                        <ListItemText
                          primary={<Typography variant="body2" fontWeight={600}>{o.titre}</Typography>}
                          secondary={`${o.typeContrat} · ${o.localisation || 'Non précisé'}`}
                        />
                        <StatusChip status={o.statut} />
                      </ListItem>
                    </React.Fragment>
                  ))}
                </List>
              )}
              {isRecruteur && (
                <Button fullWidth variant="outlined" startIcon={<AddOutlined />} sx={{ mt: 2 }} onClick={() => navigate('/offres/new')}>
                  Publier une offre
                </Button>
              )}
            </CardContent>
          </Card>
        </Grid>

        {/* Candidat: mes candidatures | Recruteur: mes offres */}
        <Grid item xs={12} md={6}>
          {isCandidat && (
            <Card>
              <CardContent>
                <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 2 }}>
                  <Typography variant="h6" fontWeight={600}>Mes candidatures</Typography>
                  <Button size="small" endIcon={<ArrowForwardOutlined />} onClick={() => navigate('/candidatures')}>Voir tout</Button>
                </Box>
                {candidatures.length === 0 ? (
                  <Typography color="text.secondary" variant="body2">Aucune candidature pour l'instant</Typography>
                ) : (
                  <List dense disablePadding>
                    {candidatures.slice(0, 5).map((c, i) => (
                      <React.Fragment key={c._id}>
                        {i > 0 && <Divider />}
                        <ListItem disablePadding sx={{ py: 1 }}>
                          <ListItemText
                            primary={<Typography variant="body2" fontWeight={600}>Offre #{c.offreId.slice(-6)}</Typography>}
                            secondary={new Date(c.datePostulation).toLocaleDateString('fr-FR')}
                          />
                          <StatusChip status={c.statut} />
                        </ListItem>
                      </React.Fragment>
                    ))}
                  </List>
                )}
              </CardContent>
            </Card>
          )}

          {(isRecruteur || isFormateur) && (
            <Card>
              <CardContent>
                <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 2 }}>
                  <Typography variant="h6" fontWeight={600}>Formations récentes</Typography>
                  <Button size="small" endIcon={<ArrowForwardOutlined />} onClick={() => navigate('/formations')}>Voir tout</Button>
                </Box>
                {formations.length === 0 ? (
                  <Typography color="text.secondary" variant="body2">Aucune formation disponible</Typography>
                ) : (
                  <List dense disablePadding>
                    {formations.map((f, i) => (
                      <React.Fragment key={f._id}>
                        {i > 0 && <Divider />}
                        <ListItem disablePadding sx={{ py: 1, cursor: 'pointer' }} onClick={() => navigate(`/formations/${f._id}`)}>
                          <Avatar sx={{ width: 32, height: 32, mr: 1.5, bgcolor: 'secondary.light', fontSize: 13 }}>
                            {f.titre[0]}
                          </Avatar>
                          <ListItemText
                            primary={<Typography variant="body2" fontWeight={600}>{f.titre}</Typography>}
                            secondary={`${f.niveau} · ${f.duree || 'Durée non précisée'}`}
                          />
                        </ListItem>
                      </React.Fragment>
                    ))}
                  </List>
                )}
              </CardContent>
            </Card>
          )}
        </Grid>

        {/* MicroProjets */}
        <Grid item xs={12}>
          <Card>
            <CardContent>
              <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 2 }}>
                <Typography variant="h6" fontWeight={600}>MicroProjets ouverts</Typography>
                <Button size="small" endIcon={<ArrowForwardOutlined />} onClick={() => navigate('/microprojets')}>Voir tout</Button>
              </Box>
              <Grid container spacing={2}>
                {microprojets.length === 0 ? (
                  <Grid item xs={12}><Typography color="text.secondary" variant="body2">Aucun projet ouvert</Typography></Grid>
                ) : (
                  microprojets.slice(0, 4).map((p) => (
                    <Grid item xs={12} sm={6} md={3} key={p._id}>
                      <Box
                        onClick={() => navigate(`/microprojets/${p._id}`)}
                        sx={{ p: 2, border: '1px solid #e0e0e0', borderRadius: 2, cursor: 'pointer', '&:hover': { borderColor: 'primary.main', bgcolor: 'primary.50' } }}
                      >
                        <Typography variant="body2" fontWeight={600} noWrap>{p.titre}</Typography>
                        <Typography variant="caption" color="text.secondary">
                          {p.domaineId?.nom || 'Domaine'} · {p.participants?.length || 0} participant(s)
                        </Typography>
                        <Box mt={1}><StatusChip status={p.statut} /></Box>
                      </Box>
                    </Grid>
                  ))
                )}
              </Grid>
            </CardContent>
          </Card>
        </Grid>
      </Grid>
    </Box>
  );
}
