import api from './axios';

export const usersAPI = {
  getAll:       (params) => api.get('/users', { params }),
  getById:      (id)     => api.get(`/users/${id}`),
  update:       (id, data) => api.put(`/users/${id}`, data),
  delete:       (id)     => api.delete(`/users/${id}`),

  // Avis
  getAvis:      (userId) => api.get(`/avis/user/${userId}`),
  createAvis:   (data)   => api.post('/avis', data),
  updateAvis:   (id, data) => api.put(`/avis/${id}`, data),
  deleteAvis:   (id)     => api.delete(`/avis/${id}`),

  // Backoffice
  backofficeStats:        ()         => api.get('/backoffice/stats'),
  backofficeUsers:        (params)   => api.get('/backoffice/users', { params }),
  createBackoffice:       (data)     => api.post('/backoffice/users', data),
  toggleActive:           (id)       => api.put(`/backoffice/users/${id}/toggle-active`),
  changeRole:             (id, role) => api.put(`/backoffice/users/${id}/role`, { role }),
  hardDelete:             (id)       => api.delete(`/backoffice/users/${id}`),
};
