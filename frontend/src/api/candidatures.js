import api from './axios';

export const candidaturesAPI = {
  // CV
  createCV:          (data)       => api.post('/cvs', data),
  getCVsByUser:      (userId)     => api.get(`/cvs/user/${userId}`),
  getCVById:         (id)         => api.get(`/cvs/${id}`),
  updateCV:          (id, data)   => api.put(`/cvs/${id}`, data),
  deleteCV:          (id)         => api.delete(`/cvs/${id}`),

  // Candidatures
  create:            (data)       => api.post('/candidatures', data),
  getByCandidat:     (id)         => api.get(`/candidatures/candidat/${id}`),
  getByOffre:        (id, params) => api.get(`/candidatures/offre/${id}`, { params }),
  getById:           (id)         => api.get(`/candidatures/${id}`),
  updateStatut:      (id, statut) => api.put(`/candidatures/${id}/statut`, { statut }),
  retirer:           (id)         => api.delete(`/candidatures/${id}`),
};
