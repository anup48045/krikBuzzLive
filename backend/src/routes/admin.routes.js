const express = require('express');
const authenticate = require('../middleware/authenticate');
const authorize = require('../middleware/authorize');
const demoSimulator = require('../simulator/demoSimulator');
const { AppError } = require('../utils/apiResponse');

const router = express.Router();

const VALID_ACTIONS = ['start', 'pause', 'resume', 'step'];

router.post(
  '/:id/simulate',
  authenticate,
  authorize('admin'),
  async (req, res, next) => {
    try {
      const action = req.body?.action;
      if (!VALID_ACTIONS.includes(action)) {
        throw new AppError(
          400,
          'VALIDATION_ERROR',
          `Invalid simulator action. Must be one of: ${VALID_ACTIONS.join(', ')}.`
        );
      }

      const matchId = req.params.id;
      if (action === 'start') {
        demoSimulator.start();
        return res.json({
          status: demoSimulator.getStatus(),
          message: `Simulator started for match "${matchId}".`,
        });
      }
      if (action === 'pause') {
        demoSimulator.pause();
        return res.json({
          status: demoSimulator.getStatus(),
          message: `Simulator paused for match "${matchId}".`,
        });
      }
      if (action === 'resume') {
        demoSimulator.resume();
        return res.json({
          status: demoSimulator.getStatus(),
          message: `Simulator resumed for match "${matchId}".`,
        });
      }

      const result = await demoSimulator.step(matchId);
      return res.json({
        status: demoSimulator.getStatus(),
        ball: result?.ball || null,
        message: `Triggered 1 simulated delivery for match "${matchId}".`,
      });
    } catch (err) {
      return next(err);
    }
  }
);

module.exports = router;
