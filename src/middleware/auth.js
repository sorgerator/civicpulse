import { config } from '../config/env.js';
import { verifyToken } from '../utils/security.js';
import { ForbiddenError, UnauthorizedError } from '../utils/errors.js';

function extractUserFromCookie(req) {
  const token = req.cookies?.[config.cookieName];
  if (!token) {
    return null;
  }
  const decoded = verifyToken(token, config.jwtSecret);
  return {
    id: decoded.sub,
    email: decoded.email,
    role: decoded.role,
    name: decoded.name,
  };
}

/**
 * Populates req.user when a valid JWT cookie is present, without failing on anonymous requests.
 */
export function optionalAuth(req, _res, next) {
  try {
    req.user = extractUserFromCookie(req);
  } catch {
    req.user = null;
  }
  next();
}

/**
 * Requires a valid authenticated session cookie; responds 401 otherwise.
 */
export function requireAuth(req, _res, next) {
  try {
    const user = extractUserFromCookie(req);
    if (!user) {
      return next(new UnauthorizedError('Please sign in to continue'));
    }
    req.user = user;
    return next();
  } catch {
    return next(new UnauthorizedError('Your session is invalid or expired'));
  }
}

/**
 * Requires an authenticated user holding the specified role.
 * @param {'citizen'|'moderator'} role
 */
export function requireRole(role) {
  return (req, _res, next) => {
    if (!req.user) {
      return next(new UnauthorizedError('Please sign in to continue'));
    }
    if (req.user.role !== role) {
      return next(new ForbiddenError(`Requires ${role} privileges`));
    }
    return next();
  };
}
