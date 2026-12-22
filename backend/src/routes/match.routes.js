const express = require('express');
const Match = require('../models/Match');
const { getBallsSince } = require('../services/ball.service');
const { AppError } = require('../utils/apiResponse');

const router = express.Router();

router.get('/', async (req, res, next) => {
  try {
    const matches = await Match.find({}).sort({ createdAt: 1 });
    res.json({
      matches: matches.map((m) => m.toSummaryJSON()),
    });
  } catch (err) {
    next(err);
  }
});

router.get('/:id/balls', async (req, res, next) => {
  try {
    const rawSince = req.query.since ?? '0';
    const since = Number(rawSince);

    if (!Number.isInteger(since) || since < 0) {
      throw new AppError(
        400,
        'VALIDATION_ERROR',
        'Query parameter "since" must be a non-negative integer.'
      );
    }

    const balls = await getBallsSince(req.params.id, since);
    res.json({ balls });
  } catch (err) {
    next(err);
  }
});

module.exports = router;
