import { api } from './apiClient.js';
import { Agreement } from '../models/Agreement.js';

const BASE = '/api/agreements';

export const agreementService = {
  async getById(id) {
    return Agreement.fromJson(await api.get(`${BASE}/${id}`));
  },

  async list(params = {}) {
    const query = new URLSearchParams(params);
    const suffix = query.toString() ? `?${query}` : '';
    const payload = await api.get(`${BASE}${suffix}`);
    return Agreement.listFromJson(payload);
  },

  async byApplication(applicationId) {
    return Agreement.fromJson(await api.get(`${BASE}/by-application/${applicationId}`));
  },

  async send(id) {
    return Agreement.fromJson(await api.patch(`${BASE}/${id}/send`));
  },

  /**
   * Sign as company or student.
   * `as` is only used by an ADMIN to choose the signing side.
   */
  async sign(id, as) {
    return Agreement.fromJson(await api.patch(`${BASE}/${id}/sign`, as ? { as } : undefined));
  },

  async cancel(id) {
    return Agreement.fromJson(await api.patch(`${BASE}/${id}/cancel`));
  }
};
