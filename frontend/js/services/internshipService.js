import { api } from './apiClient.js';
import { Internship } from '../models/Internship.js?v=3';

const BASE = '/api/internships';

export const internshipService = {
  /** Public listing. */
  async list(params = {}) {
    const query = new URLSearchParams();
    Object.entries(params).forEach(([key, value]) => {
      if (value !== undefined && value !== null && value !== '') query.set(key, value);
    });
    const suffix = query.toString() ? `?${query}` : '';
    return Internship.listFromJson(await api.get(BASE + suffix, { auth: false }));
  },

  async getById(id) {
    return Internship.fromJson(await api.get(`${BASE}/${id}`, { auth: false }));
  },

  async create(internship) {
    return Internship.fromJson(await api.post(BASE, internship.toCreatePayload()));
  },

  async update(id, patch) {
    return Internship.fromJson(await api.put(`${BASE}/${id}`, patch));
  },

  async close(id) {
    return Internship.fromJson(await api.patch(`${BASE}/${id}/close`));
  },

  async remove(id) {
    await api.delete(`${BASE}/${id}`);
  },

  async applications(id, params = {}) {
    const query = new URLSearchParams(params);
    const suffix = query.toString() ? `?${query}` : '';
    return api.get(`${BASE}/${id}/applications${suffix}`);
  }
};
