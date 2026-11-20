const mongoose = require('mongoose');
const schema = new mongoose.Schema({
  applicationId: { type: mongoose.Schema.Types.ObjectId, ref: 'Application', required: true, unique: true },
  internshipId: { type: mongoose.Schema.Types.ObjectId, ref: 'Internship', required: true },
  studentId: { type: String, required: true },
  companyId: { type: String, required: true },
  startDate: { type: Date },
  endDate: { type: Date },
  tutorName: { type: String, default: '' },
  status: { type: String, enum: ['DRAFT','SENT','SIGNED_BY_COMPANY','SIGNED_BY_STUDENT','ACTIVE','COMPLETED','CANCELLED'], default: 'DRAFT' },
  sentAt: { type: Date },
  signedByCompanyAt: { type: Date },
  signedByStudentAt: { type: Date }
}, { timestamps: true });
module.exports = mongoose.model('Agreement', schema);
