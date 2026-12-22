const { AppError } = require('../utils/apiResponse');

/**
 * In-memory rolling-window rate limiter.
 * Default chat policy: max 5 submissions per user in any rolling 10-second window.
 */
function createSlidingWindowRateLimiter({
  maxRequests = 5,
  windowMs = 10000,
  keyFn = (req) => req.user?.id || req.ip,
  message = 'Too many requests. Please wait before trying again.',
} = {}) {
  const buckets = new Map();

  function middleware(req, res, next) {
    const key = keyFn(req);
    const now = Date.now();
    const cutoff = now - windowMs;

    const timestamps = (buckets.get(key) || []).filter((ts) => ts > cutoff);
    if (timestamps.length >= maxRequests) {
      buckets.set(key, timestamps);
      return next(new AppError(429, 'RATE_LIMITED', message));
    }

    timestamps.push(now);
    buckets.set(key, timestamps);
    return next();
  }

  middleware.reset = () => buckets.clear();
  return middleware;
}

const chatRateLimiter = createSlidingWindowRateLimiter({
  maxRequests: 5,
  windowMs: 10000,
  keyFn: (req) => `chat:${req.user?.id || req.ip}`,
  message: 'Rate limit exceeded: maximum 5 chat messages per 10 seconds.',
});

module.exports = {
  createSlidingWindowRateLimiter,
  chatRateLimiter,
};
