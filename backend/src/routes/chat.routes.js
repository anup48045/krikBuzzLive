const express = require('express');
const authenticate = require('../middleware/authenticate');
const authorize = require('../middleware/authorize');
const { chatRateLimiter } = require('../middleware/rateLimit');
const {
  getChatMessages,
  postChatMessage,
  editChatMessage,
  deleteChatMessage,
  clearMatchChat,
} = require('../services/chat.service');

const router = express.Router();

router.get('/:id/chat', async (req, res, next) => {
  try {
    const messages = await getChatMessages(req.params.id);
    res.json({ messages });
  } catch (err) {
    next(err);
  }
});

router.post('/:id/chat', authenticate, chatRateLimiter, async (req, res, next) => {
  try {
    const message = await postChatMessage(req.params.id, req.user, req.body?.text);
    res.status(201).json({ message });
  } catch (err) {
    next(err);
  }
});

router.patch('/:id/chat/:messageId', authenticate, async (req, res, next) => {
  try {
    const message = await editChatMessage(
      req.params.id,
      req.params.messageId,
      req.user,
      req.body?.text
    );
    res.json({ message });
  } catch (err) {
    next(err);
  }
});

router.delete('/:id/chat/:messageId', authenticate, async (req, res, next) => {
  try {
    const result = await deleteChatMessage(
      req.params.id,
      req.params.messageId,
      req.user
    );
    res.json(result);
  } catch (err) {
    next(err);
  }
});

router.delete(
  '/:id/chat',
  authenticate,
  authorize('admin'),
  async (req, res, next) => {
    try {
      const result = await clearMatchChat(req.params.id);
      res.json(result);
    } catch (err) {
      next(err);
    }
  }
);

module.exports = router;
