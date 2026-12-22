const express = require('express');
const authenticate = require('../middleware/authenticate');
const { answerMatchQuestion } = require('../services/ask-match.service');

const router = express.Router();

router.post('/:id/ask', authenticate, async (req, res, next) => {
  try {
    const result = await answerMatchQuestion(req.params.id, req.body?.question);
    res.json(result);
  } catch (err) {
    next(err);
  }
});

module.exports = router;
