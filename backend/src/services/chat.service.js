const ChatMessage = require('../models/ChatMessage');
const Match = require('../models/Match');
const { AppError } = require('../utils/apiResponse');
const eventPublisher = require('../websocket/eventPublisher');
const { moderateText } = require('./moderation.client');

const MAX_MESSAGE_LENGTH = 280;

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

module.exports = { postChatMessage };
