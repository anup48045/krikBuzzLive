const { describe, it } = require('node:test');
const assert = require('node:assert/strict');
const jwt = require('jsonwebtoken');
const env = require('../../src/config/env');
const { signToken } = require('../../src/services/auth.service');

describe('Unit: Auth Token & Roles', () => {
  it('Signs JWT with sub, role, and email claims', () => {
    const fakeUser = {
      _id: { toString: () => '507f1f77bcf86cd799439011' },
      role: 'fan',
      email: 'fan@example.com',
    };

    const token = signToken(fakeUser);
    const decoded = jwt.verify(token, env.jwtSecret);

    assert.equal(decoded.sub, '507f1f77bcf86cd799439011');
    assert.equal(decoded.role, 'fan');
    assert.equal(decoded.email, 'fan@example.com');
    assert.ok(decoded.exp > decoded.iat);
  });
});
