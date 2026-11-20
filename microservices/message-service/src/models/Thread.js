const mongoose = require('mongoose');
const schema = new mongoose.Schema({
  // Participants (2 typically: a student and an employer).
  participants: [{
    userId: { type: String, required: true },
    role: { type: String, required: true },
    name: { type: String, default: '' }
  }],
  // Optional link to an internship offer (context of the conversation).
  internshipId: { type: String, default: '' },
  internshipTitle: { type: String, default: '' },
  subject: { type: String, default: '' },
  lastMessageAt: { type: Date, default: Date.now },
  lastMessagePreview: { type: String, default: '' },
  // Unread counters keyed by userId.
  unread: { type: Map, of: Number, default: {} }
}, { timestamps: true });
schema.index({ 'participants.userId': 1, lastMessageAt: -1 });
schema.index({ internshipId: 1 });
module.exports = mongoose.model('Thread', schema);