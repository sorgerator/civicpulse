import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { hashPassword, signToken, verifyPassword, verifyToken } from '../src/utils/security.js';

describe('security utilities', () => {
  it('hashes passwords with unique random salts and verifies accurately', async () => {
    const hashA = await hashPassword('Citizen123!');
    const hashB = await hashPassword('Citizen123!');

    assert.notEqual(hashA, hashB);
    assert.equal(await verifyPassword('Citizen123!', hashA), true);
    assert.equal(await verifyPassword('WrongPass!', hashA), false);
    assert.equal(await verifyPassword('Citizen123!', 'malformed-hash'), false);
  });

  it('signs and verifies JWT payloads and rejects tampered tokens', () => {
    const secret = 'unit-test-secret-key-at-least-32-characters';
    const token = signToken(
      { id: 'user-1', email: 'test@civicpulse.ba', role: 'citizen', name: 'Amina' },
      secret
    );

    const decoded = verifyToken(token, secret);
    assert.equal(decoded.sub, 'user-1');
    assert.equal(decoded.role, 'citizen');

    assert.throws(() => verifyToken(`${token}tamper`, secret));
    assert.throws(() => verifyToken(token, 'different-secret-key-at-least-32-chars'));
  });
});
