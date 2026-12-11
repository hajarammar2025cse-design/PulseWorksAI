import rateLimit from 'express-rate-limit';

const aiRateLimiter = rateLimit({
  windowMs: 60 * 1000,
  limit: 10,
  // This limiter is mounted after requiredAuth, so each caller has a stable user ID.
  keyGenerator: req => req.user.userId,
  handler: (req, res) => {
    res.status(429).json({ message: 'Too many AI requests. Please try again in a minute.' });
  }
});

export default aiRateLimiter;
