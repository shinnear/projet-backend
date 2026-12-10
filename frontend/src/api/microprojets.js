import api from './axios';

export const microprojetsAPI = {
  getDomaines:   ()           => api.get('/domaines'),
  getAll:        (params)     => api.get('/microprojets', { params }),
  getById:       (id)         => api.get(`/microprojets/${id}`),
  create:        (data)       => api.post('/microprojets', data),
  update:        (id, data)   => api.put(`/microprojets/${id}`, data),
  delete:        (id)         => api.delete(`/microprojets/${id}`),
  rejoindre:     (id)         => api.post(`/microprojets/${id}/rejoindre`),
  quitter:       (id)         => api.post(`/microprojets/${id}/quitter`),
  getParticipants:(id)        => api.get(`/microprojets/${id}/participants`),
};
