const express = require('express');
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

module.exports = router;
