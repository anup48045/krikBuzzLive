const express = require('express');
const authenticate = require('../middleware/authenticate');
const authService = require('../services/auth.service');

const router = express.Router();

router.post('/signup', async (req, res, next) => {
  try {
    const result = await authService.signup(req.body || {});
    res.status(201).json(result);
  } catch (err) {
    next(err);
  }
});

router.post('/login', async (req, res, next) => {
  try {
    const result = await authService.login(req.body || {});
    res.json(result);
  } catch (err) {
    next(err);
  }
});

router.get('/me', authenticate, async (req, res, next) => {
  try {
    const result = await authService.getProfile(req.user.id);
    res.json(result);
  } catch (err) {
    next(err);
  }
});

router.patch('/profile', authenticate, async (req, res, next) => {
  try {
    const result = await authService.updateProfile(req.user.id, req.body || {});
    res.json(result);
  } catch (err) {
    next(err);
  }
});

module.exports = router;
