import { api } from './apiClient.js';
import { Application } from '../models/Application.js';

const BASE = '/api/applications';
const INTERNSHIPS = '/api/internships';

export const applicationService = {
  /** Student applies to an offer. */
  async apply(internshipId, application) {
    return Application.fromJson(
      await api.post(`${INTERNSHIPS}/${internshipId}/applications`, application.toPayload())
    );
  },

  /** Applications of the logged-in student. */
  async mine(params = {}) {
    const query = new URLSearchParams(params);
    const suffix = query.toString() ? `?${query}` : '';
    return Application.listFromJson(await api.get(`${BASE}/me${suffix}`));
  },

  /** ADMIN: every application. */
  async all(params = {}) {
    const query = new URLSearchParams(params);
    const suffix = query.toString() ? `?${query}` : '';
    return api.get(`${BASE}${suffix}`);
  },

  /** Employer updates the status of an application. */
  async updateStatus(id, status) {
    return Application.fromJson(await api.patch(`${BASE}/${id}/status`, { status }));
  },

  async withdraw(id) {
    return Application.fromJson(await api.patch(`${BASE}/${id}/withdraw`));
  },

  /** Employer sets/updates the Meet link and date for an accepted application. */
  async setMeet(id, { meetLink, meetDate }) {
    return Application.fromJson(await api.patch(`${BASE}/${id}/meet`, { meetLink, meetDate }));
  }
};