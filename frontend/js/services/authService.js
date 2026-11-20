import { api, setToken } from './apiClient.js';

export const authService = {
  /** POST /api/auth/login — stores the JWT on success. */
  async login(email, password) {
    const data = await api.post('/api/auth/login', { email, password }, { auth: false });
    setToken(data.token);
    return data;
  },

  async register(payload) {
    const data = await api.post('/api/auth/register', payload, { auth: false });
    setToken(data.token);
    return data;
  },

  async me() {
    return api.get('/api/auth/me');
  }
};
