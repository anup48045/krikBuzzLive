const express = require('express');
const authenticate = require('../middleware/authenticate');
const { submitPrediction } = require('../services/prediction.service');

const router = express.Router();

router.post('/:id/predictions', authenticate, async (req, res, next) => {
  try {
    const prediction = await submitPrediction(req.params.id, req.user.id, req.body || {});
    res.status(201).json({ prediction });
  } catch (err) {
    next(err);
  }
});

module.exports = router;
