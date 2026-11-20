const mongoose = require('mongoose');
const schema = new mongoose.Schema({
  threadId: { type: mongoose.Schema.Types.ObjectId, ref: 'Thread', required: true },
  senderId: { type: String, required: true },
  senderRole: { type: String, required: true },
  senderName: { type: String, default: '' },
  content: { type: String, default: '' },
  attachmentUrl: { type: String, default: '' },
  attachmentName: { type: String, default: '' },
  readBy: { type: [String], default: [] }
}, { timestamps: true });
schema.index({ threadId: 1, createdAt: 1 });
module.exports = mongoose.model('Message', schema);