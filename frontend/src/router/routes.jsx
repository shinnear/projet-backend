import React, { lazy, Suspense } from 'react';
import { Routes, Route, Navigate } from 'react-router-dom';
import { CircularProgress, Box } from '@mui/material';
import { useAuth } from '../contexts/AuthContext';
import Layout         from '../components/Layout';
import ProtectedRoute from '../components/ProtectedRoute';

// Auth pages
import Login          from '../pages/auth/Login';
import Register       from '../pages/auth/Register';
import ForgotPassword from '../pages/auth/ForgotPassword';
import ResetPassword  from '../pages/auth/ResetPassword';

// Lazy-loaded pages
const Dashboard     = lazy(() => import('../pages/dashboard/Dashboard'));
const OffresList    = lazy(() => import('../pages/offres/OffresList'));
const OffreDetail   = lazy(() => import('../pages/offres/OffreDetail'));
const OffreForm     = lazy(() => import('../pages/offres/OffreForm'));
const Recommandations = lazy(() => import('../pages/offres/Recommandations'));
const FormationsList   = lazy(() => import('../pages/formations/FormationsList'));
const FormationDetail  = lazy(() => import('../pages/formations/FormationDetail'));
const FormationForm    = lazy(() => import('../pages/formations/FormationForm'));
const QuizzPage        = lazy(() => import('../pages/formations/QuizzPage'));
const MicroProjetsList   = lazy(() => import('../pages/microprojets/MicroProjetsList'));
const MicroProjetDetail  = lazy(() => import('../pages/microprojets/MicroProjetDetail'));
const MicroProjetForm    = lazy(() => import('../pages/microprojets/MicroProjetForm'));
const CVPage           = lazy(() => import('../pages/cv/CVPage'));
const CandidaturesPage = lazy(() => import('../pages/candidatures/CandidaturesPage'));
const RecruteurCandidatures = lazy(() => import('../pages/candidatures/RecruteurCandidatures'));
const ProfilPage       = lazy(() => import('../pages/profil/ProfilPage'));
const BackofficeDashboard = lazy(() => import('../pages/backoffice/BackofficeDashboard'));
const BackofficeUsers     = lazy(() => import('../pages/backoffice/BackofficeUsers'));

const Spinner = () => (
  <Box sx={{ display: 'flex', justifyContent: 'center', mt: 10 }}>
    <CircularProgress />
  </Box>
);

export default function AppRoutes() {
  const { isAuthenticated, isSuperadmin } = useAuth();

  return (
    <Suspense fallback={<Spinner />}>
      <Routes>
        {/* Public */}
        <Route path="/login"           element={!isAuthenticated ? <Login />          : <Navigate to="/" />} />
        <Route path="/register"        element={!isAuthenticated ? <Register />       : <Navigate to="/" />} />
        <Route path="/forgot-password" element={<ForgotPassword />} />
        <Route path="/reset-password"  element={<ResetPassword />} />

        {/* Root — redirect superadmin straight to backoffice */}
        <Route
          path="/"
          element={
            <ProtectedRoute>
              <Layout>
                {isSuperadmin ? <Navigate to="/backoffice" replace /> : <Dashboard />}
              </Layout>
            </ProtectedRoute>
          }
        />

        {/* Regular user pages — superadmin explicitly excluded */}
        <Route path="/offres"             element={<ProtectedRoute roles={['candidat','recruteur','formateur']}><Layout><OffresList /></Layout></ProtectedRoute>} />
        <Route path="/offres/new"         element={<ProtectedRoute roles={['recruteur','formateur']}><Layout><OffreForm /></Layout></ProtectedRoute>} />
        <Route path="/offres/:id"         element={<ProtectedRoute roles={['candidat','recruteur','formateur']}><Layout><OffreDetail /></Layout></ProtectedRoute>} />
        <Route path="/offres/:id/edit"    element={<ProtectedRoute roles={['recruteur','formateur']}><Layout><OffreForm /></Layout></ProtectedRoute>} />
        <Route path="/offres/:id/recommandations" element={<ProtectedRoute roles={['recruteur']}><Layout><Recommandations /></Layout></ProtectedRoute>} />

        <Route path="/formations"           element={<ProtectedRoute roles={['candidat','recruteur','formateur']}><Layout><FormationsList /></Layout></ProtectedRoute>} />
        <Route path="/formations/new"       element={<ProtectedRoute roles={['formateur']}><Layout><FormationForm /></Layout></ProtectedRoute>} />
        <Route path="/formations/:id"       element={<ProtectedRoute roles={['candidat','recruteur','formateur']}><Layout><FormationDetail /></Layout></ProtectedRoute>} />
        <Route path="/formations/:id/edit"  element={<ProtectedRoute roles={['formateur']}><Layout><FormationForm /></Layout></ProtectedRoute>} />
        <Route path="/formations/:id/quizz/:quizzId" element={<ProtectedRoute roles={['candidat','recruteur','formateur']}><Layout><QuizzPage /></Layout></ProtectedRoute>} />

        <Route path="/microprojets"          element={<ProtectedRoute roles={['candidat','recruteur','formateur']}><Layout><MicroProjetsList /></Layout></ProtectedRoute>} />
        <Route path="/microprojets/new"      element={<ProtectedRoute roles={['candidat','recruteur','formateur']}><Layout><MicroProjetForm /></Layout></ProtectedRoute>} />
        <Route path="/microprojets/:id"      element={<ProtectedRoute roles={['candidat','recruteur','formateur']}><Layout><MicroProjetDetail /></Layout></ProtectedRoute>} />
        <Route path="/microprojets/:id/edit" element={<ProtectedRoute roles={['candidat','recruteur','formateur']}><Layout><MicroProjetForm /></Layout></ProtectedRoute>} />

        <Route path="/cv"                    element={<ProtectedRoute roles={['candidat']}><Layout><CVPage /></Layout></ProtectedRoute>} />
        <Route path="/candidatures"          element={<ProtectedRoute roles={['candidat']}><Layout><CandidaturesPage /></Layout></ProtectedRoute>} />
        <Route path="/recruteur/candidatures" element={<ProtectedRoute roles={['recruteur']}><Layout><RecruteurCandidatures /></Layout></ProtectedRoute>} />

        {/* Profil — available to all authenticated users */}
        <Route path="/profil" element={<ProtectedRoute><Layout><ProfilPage /></Layout></ProtectedRoute>} />

        {/* Backoffice — superadmin only */}
        <Route path="/backoffice"       element={<ProtectedRoute roles={['superadmin']}><Layout><BackofficeDashboard /></Layout></ProtectedRoute>} />
        <Route path="/backoffice/users" element={<ProtectedRoute roles={['superadmin']}><Layout><BackofficeUsers /></Layout></ProtectedRoute>} />

        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </Suspense>
  );
}
