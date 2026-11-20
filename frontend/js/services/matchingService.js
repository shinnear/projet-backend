import { api } from './apiClient.js';

const BASE = '/api/matching';

export const matchingService = {
  /** Uploads a CV PDF and returns ranked internship matches with scores. */
  async matchCv(file) {
    const form = new FormData();
    form.append('cv', file);
    return api.postForm(`${BASE}/cv`, form);
  }
};