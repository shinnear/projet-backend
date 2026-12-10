import api from './axios';

export const offresAPI = {
  getAll:                 (params)   => api.get('/offres', { params }),
  getById:                (id)       => api.get(`/offres/${id}`),
  create:                 (data)     => api.post('/offres', data),
  update:                 (id, data) => api.put(`/offres/${id}`, data),
  delete:                 (id)       => api.delete(`/offres/${id}`),
  generateRecommandations:(id)       => api.post(`/recommandations/generate/${id}`),
  getRecommandations:     (id)       => api.get(`/recommandations/offre/${id}`),
};
