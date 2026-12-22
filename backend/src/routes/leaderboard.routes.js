const express = require('express');
const { getLeaderboard } = require('../services/leaderboard.service');

const router = express.Router();

router.get('/:id/leaderboard', async (req, res, next) => {
  try {
    const leaderboard = await getLeaderboard(req.params.id);
    res.json({ leaderboard });
  } catch (err) {
    next(err);
  }
});

module.exports = router;
