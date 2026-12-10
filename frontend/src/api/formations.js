import api from './axios';

export const formationsAPI = {
  getAll:        (params)      => api.get('/formations', { params }),
  getById:       (id)          => api.get(`/formations/${id}`),
  create:        (data)        => api.post('/formations', data),
  update:        (id, data)    => api.put(`/formations/${id}`, data),
  delete:        (id)          => api.delete(`/formations/${id}`),
  inscrire:      (id)          => api.post(`/formations/${id}/inscrire`),
  desinscrire:   (id)          => api.post(`/formations/${id}/desinscrire`),
  getInscrits:   (id)          => api.get(`/formations/${id}/inscrits`),

  // Quizz
  getQuizz:      (formationId) => api.get(`/quizz/formation/${formationId}`),
  getQuizzById:  (id)          => api.get(`/quizz/${id}`),
  createQuizz:   (data)        => api.post('/quizz', data),
  updateQuizz:   (id, data)    => api.put(`/quizz/${id}`, data),
  deleteQuizz:   (id)          => api.delete(`/quizz/${id}`),
  submitQuizz:   (id, data)    => api.post(`/quizz/${id}/submit`, data),
};
