import React, { createContext, useContext, useState, useCallback } from 'react';

const AuthContext = createContext(null);

export const AuthProvider = ({ children }) => {
  const [user,  setUser]  = useState(() => {
    try { return JSON.parse(localStorage.getItem('user')); } catch { return null; }
  });
  const [token, setToken] = useState(() => localStorage.getItem('token') || null);

  const login = useCallback((userData, jwt) => {
    setUser(userData);
    setToken(jwt);
    localStorage.setItem('user',  JSON.stringify(userData));
    localStorage.setItem('token', jwt);
  }, []);

  const logout = useCallback(() => {
    setUser(null);
    setToken(null);
    localStorage.removeItem('user');
    localStorage.removeItem('token');
  }, []);

  const updateUser = useCallback((updated) => {
    setUser(updated);
    localStorage.setItem('user', JSON.stringify(updated));
  }, []);

  const isAuthenticated = !!token && !!user;
  const role = user?.role || null;

  const isSuperadmin = role === 'superadmin';
  const isRecruteur  = role === 'recruteur'  || isSuperadmin;
  const isFormateur  = role === 'formateur'  || isSuperadmin;
  const isCandidat   = role === 'candidat';

  return (
    <AuthContext.Provider value={{
      user, token, isAuthenticated,
      role, isSuperadmin, isRecruteur, isFormateur, isCandidat,
      login, logout, updateUser,
    }}>
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = () => {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider');
  return ctx;
};
