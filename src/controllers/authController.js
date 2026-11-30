import { config } from '../config/env.js';
import { authService } from '../services/authService.js';

const COOKIE_MAX_AGE_MS = 7 * 24 * 60 * 60 * 1000;

function setAuthCookie(res, token) {
  res.cookie(config.cookieName, token, {
    httpOnly: true,
    sameSite: 'lax',
    secure: config.nodeEnv === 'production',
    maxAge: COOKIE_MAX_AGE_MS,
    path: '/',
  });
}

export const authController = {
  async register(req, res, next) {
    try {
      const { user, token } = await authService.register(req.body);
      setAuthCookie(res, token);
      res.status(201).json({ user });
    } catch (err) {
      next(err);
    }
  },

  async login(req, res, next) {
    try {
      const { user, token } = await authService.login(req.body);
      setAuthCookie(res, token);
      res.status(200).json({ user });
    } catch (err) {
      next(err);
    }
  },

  logout(_req, res) {
    res.clearCookie(config.cookieName, {
      httpOnly: true,
      sameSite: 'lax',
      secure: config.nodeEnv === 'production',
      path: '/',
    });
    res.status(200).json({ ok: true });
  },

  async me(req, res, next) {
    try {
      const user = await authService.getProfile(req.user.id);
      res.status(200).json({ user });
    } catch (err) {
      next(err);
    }
  },
};
