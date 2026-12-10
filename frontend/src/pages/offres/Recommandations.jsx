import React, { useState } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import {
  Box, Card, CardContent, Typography, Button, Alert,
  Table, TableBody, TableCell, TableContainer, TableHead, TableRow,
  LinearProgress, Chip, Avatar, CircularProgress, Paper,
} from '@mui/material';
import { TrendingUpOutlined, RefreshOutlined, ArrowBackOutlined } from '@mui/icons-material';
import { offresAPI } from '../../api/offres';
import PageHeader from '../../components/PageHeader';

export default function Recommandations() {
  const { id } = useParams();
  const navigate = useNavigate();
  const qc = useQueryClient();
  const [generated, setGenerated] = useState(false);

  const { data: offreData } = useQuery({ queryKey: ['offre', id], queryFn: () => offresAPI.getById(id) });
  const offre = offreData?.data;

  const { data, isLoading } = useQuery({
    queryKey: ['recommandations', id],
    queryFn: () => offresAPI.getRecommandations(id),
    enabled: generated,
  });

  const generateMutation = useMutation({
    mutationFn: () => offresAPI.generateRecommandations(id),
    onSuccess: () => { setGenerated(true); qc.invalidateQueries(['recommandations', id]); },
  });

  const recs = data?.data?.recommandations || [];

  const scoreColor = (score) => {
    if (score >= 75) return 'success';
    if (score >= 50) return 'warning';
    return 'error';
  };

  return (
    <Box>
      <Button startIcon={<ArrowBackOutlined />} onClick={() => navigate(`/offres/${id}`)} sx={{ mb: 2 }}>
        Retour à l'offre
      </Button>
      <PageHeader
        title="Recommandations de candidats"
        subtitle={offre ? `Offre: ${offre.titre}` : ''}
      />

      <Card sx={{ mb: 3 }}>
        <CardContent>
          <Typography variant="body2" color="text.secondary" mb={2}>
            Le système analyse les compétences de tous les candidats et calcule un score de correspondance
            avec les compétences requises pour ce poste.
          </Typography>
          {offre?.competencesRequises?.length > 0 && (
            <Box sx={{ mb: 2 }}>
              <Typography variant="subtitle2" gutterBottom>Compétences recherchées :</Typography>
              <Box sx={{ display: 'flex', gap: 1, flexWrap: 'wrap' }}>
                {offre.competencesRequises.map(c => <Chip key={c} label={c} size="small" color="primary" variant="outlined" />)}
              </Box>
            </Box>
          )}
          <Button
            variant="contained" startIcon={generateMutation.isPending ? <CircularProgress size={16} color="inherit" /> : <TrendingUpOutlined />}
            onClick={() => generateMutation.mutate()} disabled={generateMutation.isPending}
          >
            {generated ? 'Régénérer les recommandations' : 'Générer les recommandations'}
          </Button>
        </CardContent>
      </Card>

      {generateMutation.isError && (
        <Alert severity="error" sx={{ mb: 2 }}>{generateMutation.error?.response?.data?.message}</Alert>
      )}

      {isLoading && <LinearProgress sx={{ mb: 2 }} />}

      {recs.length > 0 && (
        <TableContainer component={Paper}>
          <Table>
            <TableHead>
              <TableRow sx={{ bgcolor: 'grey.50' }}>
                <TableCell>#</TableCell>
                <TableCell>Candidat</TableCell>
                <TableCell>Score</TableCell>
                <TableCell>Compétences correspondantes</TableCell>
                <TableCell>Raison</TableCell>
              </TableRow>
            </TableHead>
            <TableBody>
              {recs.map((rec, i) => (
                <TableRow key={rec._id} hover>
                  <TableCell>
                    <Chip label={`#${i + 1}`} size="small" color={i === 0 ? 'success' : i === 1 ? 'primary' : 'default'} />
                  </TableCell>
                  <TableCell>
                    <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.5 }}>
                      <Avatar sx={{ width: 32, height: 32, bgcolor: 'primary.main', fontSize: 13 }}>
                        {rec.candidatPrenom?.[0]}{rec.candidatNom?.[0]}
                      </Avatar>
                      <Box>
                        <Typography variant="body2" fontWeight={600}>
                          {rec.candidatPrenom} {rec.candidatNom}
                        </Typography>
                        <Typography variant="caption" color="text.secondary">{rec.candidatId}</Typography>
                      </Box>
                    </Box>
                  </TableCell>
                  <TableCell>
                    <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, minWidth: 120 }}>
                      <LinearProgress
                        variant="determinate" value={rec.score}
                        color={scoreColor(rec.score)}
                        sx={{ flex: 1, height: 8, borderRadius: 4 }}
                      />
                      <Typography variant="body2" fontWeight={600}>{rec.score}%</Typography>
                    </Box>
                  </TableCell>
                  <TableCell>
                    <Box sx={{ display: 'flex', gap: 0.5, flexWrap: 'wrap' }}>
                      {rec.competencesCorrespondantes?.map(c => (
                        <Chip key={c} label={c} size="small" color="success" variant="outlined" sx={{ fontSize: 11 }} />
                      ))}
                    </Box>
                  </TableCell>
                  <TableCell>
                    <Typography variant="caption" color="text.secondary">{rec.raisonRecommandation}</Typography>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </TableContainer>
      )}

      {generated && !isLoading && recs.length === 0 && (
        <Alert severity="info">Aucun candidat trouvé dans le système.</Alert>
      )}
    </Box>
  );
}
