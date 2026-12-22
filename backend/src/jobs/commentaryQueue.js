const Ball = require('../models/Ball');
const { generateCommentary } = require('../services/commentary.service');
const eventPublisher = require('../websocket/eventPublisher');

const MAX_RETRIES = 2;

function enqueueCommentary(ballDoc, matchKey, attempt = 0) {
  setImmediate(async () => {
    try {
      const commentary = await generateCommentary(ballDoc, matchKey);
      if (!commentary) return;

      await Ball.updateOne(
        { _id: ballDoc._id, commentary: null },
        { $set: { commentary } }
      );

      eventPublisher.publish(matchKey, {
        type: 'commentary',
        seq: ballDoc.seq,
        commentary,
      });
    } catch (err) {
      if (attempt < MAX_RETRIES) {
        setTimeout(() => enqueueCommentary(ballDoc, matchKey, attempt + 1), 500 * (attempt + 1));
      } else {
        console.error('[CommentaryQueueError]', err?.message || err);
      }
    }
  });
}

module.exports = { enqueueCommentary };
