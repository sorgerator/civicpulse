import http from 'node:http';
import { after, before, describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { app } from '../src/app.js';
import { checkHealth, closePool, query } from '../src/config/db.js';
import { runMigrations } from '../db/migrate.js';
import { seedDatabase } from '../db/seed.js';

let server;
let baseUrl;
let dbAvailable = false;
const createdEmails = [];
const createdIssueIds = [];

async function apiRequest(path, { method = 'GET', body, cookie } = {}) {
  const res = await fetch(`${baseUrl}${path}`, {
    method,
    headers: {
      ...(body ? { 'Content-Type': 'application/json' } : {}),
      ...(cookie ? { Cookie: cookie } : {}),
    },
    ...(body ? { body: JSON.stringify(body) } : {}),
  });
  const text = await res.text();
  const data = text ? JSON.parse(text) : null;
  const setCookie = res.headers.get('set-cookie');
  return { status: res.status, data, setCookie };
}

before(async () => {
  try {
    await checkHealth();
    await runMigrations('up');
    await seedDatabase();
    dbAvailable = true;
  } catch {
    dbAvailable = false;
    return;
  }

  server = http.createServer(app);
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  const addr = server.address();
  baseUrl = `http://127.0.0.1:${addr.port}/api/v1`;
});

after(async () => {
  if (dbAvailable) {
    for (const issueId of createdIssueIds) {
      await query('DELETE FROM issues WHERE id = $1', [issueId]);
    }
    for (const email of createdEmails) {
      await query('DELETE FROM users WHERE email = $1', [email]);
    }
  }
  if (server) {
    await new Promise((resolve) => server.close(resolve));
  }
  await closePool();
});

describe('CivicPulse API integration', () => {
  it('executes full citizen & moderator lifecycle against PostgreSQL', async (t) => {
    if (!dbAvailable) {
      t.skip('PostgreSQL is not reachable in this environment');
      return;
    }

    const health = await apiRequest('/health');
    assert.equal(health.status, 200);
    assert.equal(health.data.status, 'ok');

    const citizenEmail = `integration_${Date.now()}@civicpulse.ba`;
    createdEmails.push(citizenEmail);

    // Register citizen
    const reg = await apiRequest('/auth/register', {
      method: 'POST',
      body: { name: 'Integration Tester', email: citizenEmail, password: 'Password123!' },
    });
    assert.equal(reg.status, 201);
    assert.equal(reg.data.user.role, 'citizen');
    assert.ok(reg.setCookie?.includes('HttpOnly'));
    const citizenCookie = reg.setCookie.split(';')[0];

    // Verify /auth/me
    const me = await apiRequest('/auth/me', { cookie: citizenCookie });
    assert.equal(me.status, 200);
    assert.equal(me.data.user.email, citizenEmail);

    // Create civic issue
    const created = await apiRequest('/issues', {
      method: 'POST',
      cookie: citizenCookie,
      body: {
        title: 'Integration test damaged sidewalk',
        description: 'Loose paving tiles creating trip hazard near tram stop.',
        category: 'roads',
        severity: 'high',
        neighborhood: 'Centar',
        latitude: 43.857,
        longitude: 18.412,
      },
    });
    assert.equal(created.status, 201);
    const issueId = created.data.issue.id;
    createdIssueIds.push(issueId);
    assert.equal(created.data.issue.status, 'open');
    assert.equal(created.data.issue.statusHistory.length, 1);

    // Toggle upvote twice
    const up1 = await apiRequest(`/issues/${issueId}/upvote`, {
      method: 'POST',
      cookie: citizenCookie,
    });
    assert.equal(up1.status, 200);
    assert.equal(up1.data.hasUpvoted, true);
    assert.equal(up1.data.upvoteCount, 1);

    const up2 = await apiRequest(`/issues/${issueId}/upvote`, {
      method: 'POST',
      cookie: citizenCookie,
    });
    assert.equal(up2.status, 200);
    assert.equal(up2.data.hasUpvoted, false);
    assert.equal(up2.data.upvoteCount, 0);

    // Citizen cannot transition status
    const forbidden = await apiRequest(`/issues/${issueId}/status`, {
      method: 'PATCH',
      cookie: citizenCookie,
      body: { status: 'acknowledged' },
    });
    assert.equal(forbidden.status, 403);

    // Moderator logs in and transitions status through state machine
    const modLogin = await apiRequest('/auth/login', {
      method: 'POST',
      body: { email: 'moderator@civicpulse.ba', password: 'Moderator123!' },
    });
    assert.equal(modLogin.status, 200);
    const modCookie = modLogin.setCookie.split(';')[0];

    // Invalid jump open -> resolved -> 409
    const invalidJump = await apiRequest(`/issues/${issueId}/status`, {
      method: 'PATCH',
      cookie: modCookie,
      body: { status: 'resolved' },
    });
    assert.equal(invalidJump.status, 409);

    // Valid transitions open -> acknowledged -> in_progress -> resolved
    await apiRequest(`/issues/${issueId}/status`, {
      method: 'PATCH',
      cookie: modCookie,
      body: { status: 'acknowledged', note: 'Reviewed by inspector' },
    });
    await apiRequest(`/issues/${issueId}/status`, {
      method: 'PATCH',
      cookie: modCookie,
      body: { status: 'in_progress', note: 'Repair crew on site' },
    });
    const resolved = await apiRequest(`/issues/${issueId}/status`, {
      method: 'PATCH',
      cookie: modCookie,
      body: { status: 'resolved', note: 'Paving restored' },
    });
    assert.equal(resolved.status, 200);
    assert.equal(resolved.data.issue.status, 'resolved');
    assert.equal(resolved.data.issue.statusHistory.length, 4);

    // Analytics reflects live SQL data
    const analytics = await apiRequest('/analytics');
    assert.equal(analytics.status, 200);
    assert.ok(analytics.data.totals.all >= 1);
    assert.ok(Array.isArray(analytics.data.byCategory));
  });
});
