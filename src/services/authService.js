import { config } from '../config/env.js';
import { userRepository } from '../repositories/userRepository.js';
import { ConflictError, NotFoundError, UnauthorizedError } from '../utils/errors.js';
import * as defaultSecurity from '../utils/security.js';
import { validateLoginInput, validateRegisterInput } from '../utils/validators.js';

function sanitizeUser(user) {
  return {
    id: user.id,
    name: user.name,
    email: user.email,
    role: user.role,
    createdAt: user.created_at,
  };
}

/**
 * Creates the authentication service with injected dependencies for clean unit testing.
 */
export function createAuthService({
  userRepo = userRepository,
  security = defaultSecurity,
  jwtSecret = config.jwtSecret,
} = {}) {
  return {
    async register(body) {
      const { name, email, password } = validateRegisterInput(body);
      const existing = await userRepo.findByEmail(email);
      if (existing) {
        throw new ConflictError('An account with this email already exists');
      }

      const passwordHash = await security.hashPassword(password);
      // Public signup always assigns 'citizen' to prevent role escalation.
      const created = await userRepo.createUser({
        name,
        email,
        passwordHash,
        role: 'citizen',
      });

      const user = sanitizeUser(created);
      const token = security.signToken(user, jwtSecret);
      return { user, token };
    },

    async login(body) {
      const { email, password } = validateLoginInput(body);
      const record = await userRepo.findByEmail(email);
      if (!record) {
        throw new UnauthorizedError('Invalid email or password');
      }

      const matches = await security.verifyPassword(password, record.password_hash);
      if (!matches) {
        throw new UnauthorizedError('Invalid email or password');
      }

      const user = sanitizeUser(record);
      const token = security.signToken(user, jwtSecret);
      return { user, token };
    },

    async getProfile(userId) {
      const record = await userRepo.findById(userId);
      if (!record) {
        throw new NotFoundError('User account not found');
      }
      return sanitizeUser(record);
    },
  };
}

export const authService = createAuthService();
