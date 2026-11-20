import { api } from './apiClient.js';

/** Téléversement d'une pièce jointe PDF (CV ou lettre de motivation). */
export const uploadService = {
  async uploadPdf(file) {
    const form = new FormData();
    form.append('file', file);
    return api.postForm('/api/uploads', form);
  }
};
