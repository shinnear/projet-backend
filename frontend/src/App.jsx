import React from 'react';
import { AuthProvider } from './contexts/AuthContext';
import AppRoutes from './router/routes';

export default function App() {
  return (
    <AuthProvider>
      <AppRoutes />
    </AuthProvider>
  );
}
