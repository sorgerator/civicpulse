import crypto from 'node:crypto';
import { promisify } from 'node:util';
import jwt from 'jsonwebtoken';

const scryptAsync = promisify(crypto.scrypt);
const KEY_LENGTH = 64;
const SALT_BYTES = 16;

/**
 * Hashes a plaintext password using scrypt with a unique random 16-byte salt.
 * Stored format: `<saltHex>:<derivedKeyHex>`.
 * @param {string} password
 * @returns {Promise<string>}
 */
export async function hashPassword(password) {
  const salt = crypto.randomBytes(SALT_BYTES).toString('hex');
  const derivedKey = await scryptAsync(password, salt, KEY_LENGTH);
  return `${salt}:${derivedKey.toString('hex')}`;
}

/**
 * Verifies a plaintext password against a stored `<salt>:<hash>` string
 * using constant-time comparison to prevent timing side-channels.
 * @param {string} password
 * @param {string} storedHash
 * @returns {Promise<boolean>}
 */
export async function verifyPassword(password, storedHash) {
  if (typeof storedHash !== 'string' || !storedHash.includes(':')) {
    return false;
  }
  const [salt, keyHex] = storedHash.split(':');
  if (!salt || !keyHex) {
    return false;
  }

  const expectedBuffer = Buffer.from(keyHex, 'hex');
  const derivedBuffer = await scryptAsync(password, salt, KEY_LENGTH);

  if (expectedBuffer.length !== derivedBuffer.length) {
    return false;
  }

  return crypto.timingSafeEqual(expectedBuffer, derivedBuffer);
}

/**
 * Signs a short-lived JWT containing user identity and role claims.
 * @param {{ id: string, email: string, role: string, name: string }} user
 * @param {string} secret
 * @returns {string}
 */
export function signToken(user, secret) {
  return jwt.sign(
    {
      sub: user.id,
      email: user.email,
      role: user.role,
      name: user.name,
    },
    secret,
    { expiresIn: '7d' }
  );
}

/**
 * Verifies a JWT and returns the decoded claim payload.
 * @param {string} token
 * @param {string} secret
 */
export function verifyToken(token, secret) {
  return jwt.verify(token, secret);
}
