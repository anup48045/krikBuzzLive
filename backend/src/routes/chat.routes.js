const express = require('express');
const authenticate = require('../middleware/authenticate');
const { chatRateLimiter } = require('../middleware/rateLimit');
const { postChatMessage } = require('../services/chat.service');

const router = express.Router();

router.post('/:id/chat', authenticate, chatRateLimiter, async (req, res, next) => {
  try {
    const message = await postChatMessage(req.params.id, req.user, req.body?.text);
    res.status(201).json({ message });
  } catch (err) {
    next(err);
  }
});

module.exports = router;
