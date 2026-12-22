const ChatMessage = require('../models/ChatMessage');
const Match = require('../models/Match');
const { AppError } = require('../utils/apiResponse');
const eventPublisher = require('../websocket/eventPublisher');
const { moderateText } = require('./moderation.client');

const MAX_MESSAGE_LENGTH = 280;

async function getChatMessages(matchKey, limit = 100) {
  const match = await Match.findOne({ matchKey }).lean();
  if (!match) {
    throw new AppError(404, 'MATCH_NOT_FOUND', `Match "${matchKey}" not found.`);
  }

  const docs = await ChatMessage.find({ matchId: match._id })
    .sort({ createdAt: -1 })
    .limit(limit);

  return docs.reverse().map((doc) => doc.toPublicJSON());
}

async function postChatMessage(matchKey, user, rawText) {
  const text = typeof rawText === 'string' ? rawText.trim() : '';

  if (!text) {
    throw new AppError(400, 'VALIDATION_ERROR', 'Chat message text cannot be empty.');
  }
  if (text.length > MAX_MESSAGE_LENGTH) {
    throw new AppError(
      400,
      'VALIDATION_ERROR',
      `Chat message cannot exceed ${MAX_MESSAGE_LENGTH} characters.`
    );
  }

  const match = await Match.findOne({ matchKey }).lean();
  if (!match) {
    throw new AppError(404, 'MATCH_NOT_FOUND', `Match "${matchKey}" not found.`);
  }

  // Synchronous moderation before persistence or broadcast
  const modResult = await moderateText(text);
  if (!modResult.approved) {
    throw new AppError(
      422,
      'MESSAGE_REJECTED',
      'This message violates chat guidelines.'
    );
  }

  const doc = await ChatMessage.create({
    matchId: match._id,
    userId: user.id,
    userName: user.name,
    text,
    moderation: {
      status: 'approved',
      model: modResult.model,
      labels: modResult.labels,
      scores: modResult.scores,
    },
  });

  const publicMsg = doc.toPublicJSON();

  eventPublisher.publish(matchKey, {
    type: 'chat',
    message: publicMsg,
  });

  return publicMsg;
}

async function editChatMessage(matchKey, messageId, user, rawText) {
  const text = typeof rawText === 'string' ? rawText.trim() : '';
  if (!text) {
    throw new AppError(400, 'VALIDATION_ERROR', 'Chat message text cannot be empty.');
  }
  if (text.length > MAX_MESSAGE_LENGTH) {
    throw new AppError(
      400,
      'VALIDATION_ERROR',
      `Chat message cannot exceed ${MAX_MESSAGE_LENGTH} characters.`
    );
  }

  const match = await Match.findOne({ matchKey }).lean();
  if (!match) {
    throw new AppError(404, 'MATCH_NOT_FOUND', `Match "${matchKey}" not found.`);
  }

  const doc = await ChatMessage.findOne({ _id: messageId, matchId: match._id });
  if (!doc) {
    throw new AppError(404, 'MESSAGE_NOT_FOUND', 'Chat message not found.');
  }

  if (doc.userId.toString() !== user.id) {
    throw new AppError(403, 'FORBIDDEN', 'You can only edit your own chat messages.');
  }

  const modResult = await moderateText(text);
  if (!modResult.approved) {
    throw new AppError(
      422,
      'MESSAGE_REJECTED',
      'This message violates chat guidelines.'
    );
  }

  doc.text = text;
  doc.editedAt = new Date();
  doc.moderation = {
    status: 'approved',
    model: modResult.model,
    labels: modResult.labels,
    scores: modResult.scores,
  };
  await doc.save();

  const publicMsg = doc.toPublicJSON();
  eventPublisher.publish(matchKey, {
    type: 'chat_updated',
    message: publicMsg,
  });

  return publicMsg;
}

async function deleteChatMessage(matchKey, messageId, user) {
  const match = await Match.findOne({ matchKey }).lean();
  if (!match) {
    throw new AppError(404, 'MATCH_NOT_FOUND', `Match "${matchKey}" not found.`);
  }

  const doc = await ChatMessage.findOne({ _id: messageId, matchId: match._id });
  if (!doc) {
    throw new AppError(404, 'MESSAGE_NOT_FOUND', 'Chat message not found.');
  }

  const isOwner = doc.userId.toString() === user.id;
  const isAdmin = user.role === 'admin';
  if (!isOwner && !isAdmin) {
    throw new AppError(
      403,
      'FORBIDDEN',
      'You do not have permission to delete this chat message.'
    );
  }

  await ChatMessage.deleteOne({ _id: doc._id });
  eventPublisher.publish(matchKey, {
    type: 'chat_deleted',
    messageId: doc._id.toString(),
  });

  return { deletedId: doc._id.toString() };
}

async function clearMatchChat(matchKey) {
  const match = await Match.findOne({ matchKey }).lean();
  if (!match) {
    throw new AppError(404, 'MATCH_NOT_FOUND', `Match "${matchKey}" not found.`);
  }

  const result = await ChatMessage.deleteMany({ matchId: match._id });
  eventPublisher.publish(matchKey, {
    type: 'chat_cleared',
    matchId: matchKey,
  });

  return { deletedCount: result.deletedCount || 0 };
}

module.exports = {
  getChatMessages,
  postChatMessage,
  editChatMessage,
  deleteChatMessage,
  clearMatchChat,
};
