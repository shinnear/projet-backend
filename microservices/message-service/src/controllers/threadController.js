const Thread = require('../models/Thread');
const Message = require('../models/Message');
const ApiError = require('../utils/apiError');

function isParticipant(thread, userId) {
  return (thread.participants || []).some((p) => p.userId === userId);
}

async function listThreads(req, res, next) {
  try {
    const userId = req.user.userId;
    const threads = await Thread.find({ 'participants.userId': userId })
      .sort({ lastMessageAt: -1 })
      .limit(50);
    const result = threads.map((t) => {
      const unread = (t.unread && t.unread.get) ? (t.unread.get(userId) || 0) : (t.unread && t.unread[userId]) || 0;
      return {
        _id: t._id,
        participants: t.participants,
        internshipId: t.internshipId,
        internshipTitle: t.internshipTitle,
        subject: t.subject,
        lastMessageAt: t.lastMessageAt,
        lastMessagePreview: t.lastMessagePreview,
        unread,
        createdAt: t.createdAt,
        updatedAt: t.updatedAt
      };
    });
    res.json({ data: result, meta: { total: result.length } });
  } catch (e) { next(e); }
}

async function createThread(req, res, next) {
  try {
    const me = req.user;
    const body = req.body || {};
    const recipientId = body.recipientId;
    const recipientRole = body.recipientRole || 'EMPLOYER';
    const recipientName = body.recipientName || recipientId;
    if (!recipientId) throw new ApiError(400, 'VALIDATION_ERROR', 'recipientId requis');
    if (recipientId === me.userId) throw new ApiError(400, 'VALIDATION_ERROR', 'Impossible de se contacter soi-même');

    const content = (body.content || '').trim();
    if (!content && !body.attachmentUrl) throw new ApiError(400, 'VALIDATION_ERROR', 'Message vide');

    // Reuse an existing thread between the same two users for the same internship (if any).
    const internshipId = body.internshipId || '';
    const query = {
      'participants.userId': { $all: [me.userId, recipientId] },
      internshipId: internshipId
    };
    let thread = await Thread.findOne(query);

    if (!thread) {
      thread = await Thread.create({
        participants: [
          { userId: me.userId, role: me.role, name: me.name },
          { userId: recipientId, role: recipientRole, name: recipientName }
        ],
        internshipId,
        internshipTitle: body.internshipTitle || '',
        subject: body.subject || '',
        lastMessageAt: new Date(),
        lastMessagePreview: content.slice(0, 80),
        unread: { [recipientId]: 1 }
      });
    } else {
      // bump last message metadata
      thread.lastMessageAt = new Date();
      thread.lastMessagePreview = content.slice(0, 80);
      const cur = (thread.unread && thread.unread.get) ? (thread.unread.get(recipientId) || 0) : 0;
      if (thread.unread && typeof thread.unread.set === 'function') thread.unread.set(recipientId, cur + 1);
      else { thread.unread = thread.unread || {}; thread.unread[recipientId] = cur + 1; }
      await thread.save();
    }

    const message = await Message.create({
      threadId: thread._id,
      senderId: me.userId,
      senderRole: me.role,
      senderName: me.name,
      content,
      attachmentUrl: body.attachmentUrl || '',
      attachmentName: body.attachmentName || '',
      readBy: [me.userId]
    });

    res.status(201).json({ thread, message });
  } catch (e) { next(e); }
}

async function getThread(req, res, next) {
  try {
    const thread = await Thread.findById(req.params.id);
    if (!thread) throw new ApiError(404, 'NOT_FOUND', 'Thread not found');
    if (!isParticipant(thread, req.user.userId) && req.user.role !== 'ADMIN') {
      throw new ApiError(403, 'FORBIDDEN', 'Not a participant');
    }
    const page = Math.max(1, parseInt(req.query.page, 10) || 1);
    const limit = Math.min(100, Math.max(1, parseInt(req.query.limit, 10) || 50));
    const [items, total] = await Promise.all([
      Message.find({ threadId: thread._id }).sort({ createdAt: 1 }).skip((page - 1) * limit).limit(limit),
      Message.countDocuments({ threadId: thread._id })
    ]);

    // Mark as read for current user.
    const userId = req.user.userId;
    if (thread.unread && typeof thread.unread.set === 'function') thread.unread.set(userId, 0);
    else if (thread.unread) thread.unread[userId] = 0;
    await thread.save();
    await Message.updateMany({ threadId: thread._id, readBy: { $ne: userId } }, { $addToSet: { readBy: userId } });

    res.json({ thread, data: items, meta: { page, limit, total, pages: Math.ceil(total / limit) } });
  } catch (e) { next(e); }
}

async function sendMessage(req, res, next) {
  try {
    const thread = await Thread.findById(req.params.id);
    if (!thread) throw new ApiError(404, 'NOT_FOUND', 'Thread not found');
    if (!isParticipant(thread, req.user.userId) && req.user.role !== 'ADMIN') {
      throw new ApiError(403, 'FORBIDDEN', 'Not a participant');
    }
    const body = req.body || {};
    const content = (body.content || '').trim();
    if (!content && !body.attachmentUrl) throw new ApiError(400, 'VALIDATION_ERROR', 'Message vide');

    const message = await Message.create({
      threadId: thread._id,
      senderId: req.user.userId,
      senderRole: req.user.role,
      senderName: req.user.name,
      content,
      attachmentUrl: body.attachmentUrl || '',
      attachmentName: body.attachmentName || '',
      readBy: [req.user.userId]
    });

    thread.lastMessageAt = new Date();
    thread.lastMessagePreview = (content || (body.attachmentName || 'Pièce jointe')).slice(0, 80);
    const recipient = (thread.participants || []).find((p) => p.userId !== req.user.userId);
    if (recipient) {
      const cur = (thread.unread && thread.unread.get) ? (thread.unread.get(recipient.userId) || 0) : (thread.unread && thread.unread[recipient.userId]) || 0;
      if (thread.unread && typeof thread.unread.set === 'function') thread.unread.set(recipient.userId, cur + 1);
      else { thread.unread = thread.unread || {}; thread.unread[recipient.userId] = cur + 1; }
    }
    await thread.save();

    res.status(201).json(message);
  } catch (e) { next(e); }
}

module.exports = { listThreads, createThread, getThread, sendMessage };