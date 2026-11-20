import { api } from './apiClient.js';

const BASE = '/api/messages';

export const messageService = {
  async listThreads() {
    const payload = await api.get(`${BASE}/threads`);
    return Array.isArray(payload && payload.data) ? payload.data : [];
  },
  async createThread(payload) {
    return api.post(`${BASE}/threads`, payload);
  },
  async getThread(id, params = {}) {
    const query = new URLSearchParams(params);
    const suffix = query.toString() ? `?${query}` : '';
    return api.get(`${BASE}/threads/${id}${suffix}`);
  },
  async sendMessage(id, payload) {
    return api.post(`${BASE}/threads/${id}/messages`, payload);
  }
};