const mongoose = require('mongoose');
const schema = new mongoose.Schema({
  companyId: { type: String, required: true },
  employerId: { type: String, required: true },
  title: { type: String, required: true },
  description: { type: String, default: '' },
  type: { type: String, enum: ['STAGE_PFE','STAGE_ETE','STAGE_OBSERVATION','ALTERNANCE'], required: true },
  domain: { type: String, default: '' },
  metier: { type: String, default: '' },
  skills: { type: [String], default: [] },
  region: { type: String, default: '' },
  durationMonths: { type: Number, default: 0 },
  startDate: { type: Date },
  remunerated: { type: Boolean, default: false },
  salary: { type: Number, default: 0 },
  places: { type: Number, default: 1, min: 0 },
  status: { type: String, enum: ['OPEN','CLOSED','EXPIRED'], default: 'OPEN' },
  deadline: { type: Date, required: true }
}, { timestamps: true });
schema.index({ status: 1, region: 1, type: 1 });
schema.index({ title: 'text', description: 'text', skills: 'text', metier: 'text' });
module.exports = mongoose.model('Internship', schema);
