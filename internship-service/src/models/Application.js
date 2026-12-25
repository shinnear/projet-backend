const mongoose = require('mongoose');
const schema = new mongoose.Schema({
  internshipId: { type: mongoose.Schema.Types.ObjectId, ref: 'Internship', required: true },
  studentId: { type: String, required: true },
  // Informations saisies par l'├®tudiant dans le formulaire de candidature.
  fullName: { type: String, default: '' },
  email: { type: String, default: '' },
  phone: { type: String, default: '' },
  school: { type: String, default: '' },
  level: { type: String, default: '' },
  specialty: { type: String, default: '' },
  cvUrl: { type: String, default: '' },
  availability: { type: Date, default: null },
  coverLetter: { type: String, default: '' },
  coverLetterUrl: { type: String, default: '' },
  status: { type: String, enum: ['SUBMITTED','SHORTLISTED','ACCEPTED','REJECTED','WITHDRAWN'], default: 'SUBMITTED' },
  // Lien Meet (visio) pr├®vu pour l'entretien / le suivi, saisi par l'employeur.
  meetLink: { type: String, default: '' },
  meetDate: { type: Date, default: null }
}, { timestamps: true });
schema.index({ internshipId: 1, studentId: 1 }, { unique: true });
module.exports = mongoose.model('Application', schema);