import React, { useState, useEffect, useCallback } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { useQuery, useMutation } from '@tanstack/react-query';
import {
  Box, Card, CardContent, Typography, Button, Radio, RadioGroup,
  FormControlLabel, FormControl, LinearProgress, Alert, Chip,
  CircularProgress, Divider, Stack, Paper,
} from '@mui/material';
import {
  ArrowBackOutlined, ArrowForwardOutlined, CheckCircleOutlined,
  TimerOutlined, QuizOutlined, EmojiEventsOutlined,
} from '@mui/icons-material';
import { formationsAPI } from '../../api/formations';
import { useAuth } from '../../contexts/AuthContext';

const MENTION_COLOR = {
  Excellent:    'success',
  'Très bien':  'success',
  Bien:         'primary',
  Passable:     'warning',
  Insuffisant:  'error',
};

export default function QuizzPage() {
  const { id: formationId, quizzId } = useParams();
  const navigate = useNavigate();
  const { user } = useAuth();

  const [currentQ,   setCurrentQ]   = useState(0);
  const [reponses,   setReponses]   = useState({});
  const [submitted,  setSubmitted]  = useState(false);
  const [result,     setResult]     = useState(null);
  const [timeLeft,   setTimeLeft]   = useState(null);
  const [started,    setStarted]    = useState(false);

  const { data, isLoading } = useQuery({
    queryKey: ['quizz-detail', quizzId],
    queryFn: () => formationsAPI.getQuizzById(quizzId),
  });

  const quizz     = data?.data;
  const questions = quizz?.questions || [];

  // Timer
  useEffect(() => {
    if (!started || !quizz?.dureeMax || submitted) return;
    setTimeLeft(quizz.dureeMax * 60);
  }, [started, quizz, submitted]);

  useEffect(() => {
    if (timeLeft === null || timeLeft <= 0 || submitted) return;
    const timer = setInterval(() => {
      setTimeLeft(t => {
        if (t <= 1) { clearInterval(timer); handleSubmit(); return 0; }
        return t - 1;
      });
    }, 1000);
    return () => clearInterval(timer);
  }, [timeLeft, submitted]);

  const submitMutation = useMutation({
    mutationFn: (data) => formationsAPI.submitQuizz(quizzId, data),
    onSuccess: (res) => { setResult(res.data); setSubmitted(true); },
  });

  const handleSubmit = useCallback(() => {
    const reponsesArray = questions.map((_, i) => reponses[i] || '');
    submitMutation.mutate({ reponses: reponsesArray });
  }, [questions, reponses, submitMutation]);

  const formatTime = (secs) => {
    const m = Math.floor(secs / 60).toString().padStart(2, '0');
    const s = (secs % 60).toString().padStart(2, '0');
    return `${m}:${s}`;
  };

  if (isLoading) return <Box sx={{ display: 'flex', justifyContent: 'center', mt: 10 }}><CircularProgress /></Box>;
  if (!quizz)    return <Alert severity="error">Quizz introuvable</Alert>;

  // Start screen
  if (!started) {
    return (
      <Box sx={{ maxWidth: 600, mx: 'auto', mt: 4 }}>
        <Button startIcon={<ArrowBackOutlined />} onClick={() => navigate(`/formations/${formationId}`)} sx={{ mb: 2 }}>
          Retour à la formation
        </Button>
        <Card>
          <CardContent sx={{ p: 4, textAlign: 'center' }}>
            <QuizOutlined sx={{ fontSize: 64, color: 'secondary.main', mb: 2 }} />
            <Typography variant="h5" fontWeight={700} gutterBottom>{quizz.titre}</Typography>
            <Stack direction="row" spacing={2} justifyContent="center" sx={{ mb: 3 }}>
              <Chip label={`${questions.length} questions`} icon={<QuizOutlined />} />
              {quizz.dureeMax && <Chip label={`${quizz.dureeMax} minutes`} icon={<TimerOutlined />} color="warning" />}
            </Stack>
            <Typography color="text.secondary" mb={3}>
              Répondez à toutes les questions. Vous ne pouvez soumettre qu'une seule fois.
              {quizz.dureeMax && ` Le quizz se soumettra automatiquement après ${quizz.dureeMax} minutes.`}
            </Typography>
            <Button variant="contained" size="large" onClick={() => setStarted(true)}>
              Commencer le quizz
            </Button>
          </CardContent>
        </Card>
      </Box>
    );
  }

  // Results screen
  if (submitted && result) {
    return (
      <Box sx={{ maxWidth: 700, mx: 'auto', mt: 4 }}>
        <Card sx={{ mb: 3 }}>
          <CardContent sx={{ p: 4, textAlign: 'center' }}>
            <EmojiEventsOutlined sx={{ fontSize: 64, color: result.pourcentage >= 60 ? 'success.main' : 'error.main', mb: 2 }} />
            <Typography variant="h5" fontWeight={700} gutterBottom>Résultats du quizz</Typography>
            <Typography variant="h3" fontWeight={700} color={result.pourcentage >= 60 ? 'success.main' : 'error.main'}>
              {result.pourcentage}%
            </Typography>
            <Chip label={result.mention} color={MENTION_COLOR[result.mention] || 'default'} sx={{ mt: 1, mb: 2, fontSize: 16, px: 2, py: 1 }} />
            <Typography color="text.secondary">
              {result.scoreObtenu} / {result.totalPoints} points
            </Typography>
          </CardContent>
        </Card>

        <Typography variant="h6" fontWeight={600} gutterBottom>Détail des réponses</Typography>
        <Stack spacing={2}>
          {result.details?.map((d, i) => (
            <Paper key={i} sx={{ p: 2, border: '1px solid', borderColor: d.correct ? 'success.light' : 'error.light' }}>
              <Box sx={{ display: 'flex', justifyContent: 'space-between', mb: 1 }}>
                <Typography variant="body2" fontWeight={600}>Question {d.numeroQuestion}</Typography>
                <Chip
                  label={d.correct ? `+${d.pointsMax} pts` : '0 pt'}
                  color={d.correct ? 'success' : 'error'} size="small"
                />
              </Box>
              <Typography variant="body2" mb={1}>{d.enonce}</Typography>
              <Box sx={{ display: 'flex', gap: 2 }}>
                <Typography variant="caption" color="text.secondary">Votre réponse: <strong>{d.reponseCandidat || '—'}</strong></Typography>
                {!d.correct && <Typography variant="caption" color="success.main">Bonne réponse: <strong>{d.bonneReponse}</strong></Typography>}
              </Box>
            </Paper>
          ))}
        </Stack>

        <Button variant="contained" sx={{ mt: 3 }} onClick={() => navigate(`/formations/${formationId}`)}>
          Retour à la formation
        </Button>
      </Box>
    );
  }

  // Quiz screen
  const q = questions[currentQ];
  const answered = Object.keys(reponses).length;

  return (
    <Box sx={{ maxWidth: 700, mx: 'auto' }}>
      {/* Header */}
      <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 2 }}>
        <Typography variant="h6" fontWeight={600}>{quizz.titre}</Typography>
        {timeLeft !== null && (
          <Chip
            label={formatTime(timeLeft)} icon={<TimerOutlined />}
            color={timeLeft < 60 ? 'error' : timeLeft < 300 ? 'warning' : 'default'}
          />
        )}
      </Box>

      {/* Progress */}
      <Box sx={{ mb: 2 }}>
        <Box sx={{ display: 'flex', justifyContent: 'space-between', mb: 0.5 }}>
          <Typography variant="caption" color="text.secondary">Question {currentQ + 1} sur {questions.length}</Typography>
          <Typography variant="caption" color="text.secondary">{answered} répondu(s)</Typography>
        </Box>
        <LinearProgress variant="determinate" value={((currentQ + 1) / questions.length) * 100} sx={{ height: 6, borderRadius: 3 }} />
      </Box>

      <Card>
        <CardContent sx={{ p: 3 }}>
          <Box sx={{ display: 'flex', justifyContent: 'space-between', mb: 2 }}>
            <Chip label={`${q.points} point(s)`} size="small" color="primary" variant="outlined" />
          </Box>
          <Typography variant="h6" fontWeight={600} gutterBottom>{q.enonce}</Typography>
          <Divider sx={{ my: 2 }} />

          <FormControl fullWidth>
            <RadioGroup value={reponses[currentQ] || ''} onChange={(e) => setReponses(r => ({ ...r, [currentQ]: e.target.value }))}>
              {q.choix?.map((choice, ci) => (
                <FormControlLabel
                  key={ci} value={choice} control={<Radio />} label={choice}
                  sx={{
                    mb: 1, p: 1.5, borderRadius: 2, border: '1px solid',
                    borderColor: reponses[currentQ] === choice ? 'primary.main' : 'divider',
                    bgcolor: reponses[currentQ] === choice ? 'primary.50' : 'transparent',
                    '&:hover': { bgcolor: 'grey.50' },
                    transition: 'all 0.15s',
                  }}
                />
              ))}
            </RadioGroup>
          </FormControl>
        </CardContent>
      </Card>

      {/* Navigation */}
      <Box sx={{ display: 'flex', justifyContent: 'space-between', mt: 2 }}>
        <Button
          startIcon={<ArrowBackOutlined />}
          onClick={() => setCurrentQ(q => Math.max(0, q - 1))}
          disabled={currentQ === 0}
        >
          Précédent
        </Button>

        {currentQ < questions.length - 1 ? (
          <Button
            variant="contained" endIcon={<ArrowForwardOutlined />}
            onClick={() => setCurrentQ(q => q + 1)}
          >
            Suivant
          </Button>
        ) : (
          <Button
            variant="contained" color="success" startIcon={<CheckCircleOutlined />}
            onClick={handleSubmit} disabled={submitMutation.isPending}
          >
            {submitMutation.isPending ? 'Soumission...' : 'Soumettre le quizz'}
          </Button>
        )}
      </Box>

      {/* Quick nav dots */}
      <Box sx={{ display: 'flex', justifyContent: 'center', gap: 0.5, mt: 2 }}>
        {questions.map((_, i) => (
          <Box
            key={i} onClick={() => setCurrentQ(i)}
            sx={{
              width: 10, height: 10, borderRadius: '50%', cursor: 'pointer',
              bgcolor: i === currentQ ? 'primary.main' : reponses[i] ? 'success.main' : 'grey.300',
            }}
          />
        ))}
      </Box>
    </Box>
  );
}
