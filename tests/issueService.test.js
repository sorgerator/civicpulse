import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { ALLOWED_TRANSITIONS, createIssueService } from '../src/services/issueService.js';
import { ConflictError, ForbiddenError, NotFoundError } from '../src/utils/errors.js';

const ISSUE_ID = '550e8400-e29b-41d4-a716-446655440001';
const OWNER_ID = '550e8400-e29b-41d4-a716-446655440010';
const OTHER_USER_ID = '550e8400-e29b-41d4-a716-446655440020';
const MOD_ID = '550e8400-e29b-41d4-a716-446655440099';

function createMockRepo(initialStatus = 'open') {
  let current = {
    id: ISSUE_ID,
    title: 'Broken crosswalk signal',
    description: 'Pedestrian signal button stuck on north side.',
    category: 'transit',
    status: initialStatus,
    severity: 'high',
    neighborhood: 'Centar',
    latitude: 43.8563,
    longitude: 18.4131,
    reporter_id: OWNER_ID,
    resolved_at: null,
  };

  return {
    async findRawById(id) {
      return id === ISSUE_ID ? { ...current } : null;
    },
    async updateById(id, updates) {
      current = { ...current, ...updates };
      return { ...current };
    },
    async deleteById() {
      return true;
    },
    async updateStatusWithHistory({ toStatus, resolvedAt, note }) {
      current = { ...current, status: toStatus, resolved_at: resolvedAt };
      return { ...current, lastNote: note };
    },
  };
}

describe('issueService domain rules', () => {
  it('allows owner or moderator to update/delete, but blocks unrelated citizens', async () => {
    const service = createIssueService({ issueRepo: createMockRepo() });

    await assert.rejects(
      () =>
        service.updateIssue(
          ISSUE_ID,
          { title: 'Attempted unauthorized edit' },
          { id: OTHER_USER_ID, role: 'citizen' }
        ),
      ForbiddenError
    );

    const updated = await service.updateIssue(
      ISSUE_ID,
      { title: 'Updated by issue reporter' },
      { id: OWNER_ID, role: 'citizen' }
    );
    assert.equal(updated.title, 'Updated by issue reporter');

    await assert.doesNotReject(() =>
      service.deleteIssue(ISSUE_ID, { id: MOD_ID, role: 'moderator' })
    );
  });

  it('rejects status transitions from citizens and invalid state jumps', async () => {
    const service = createIssueService({ issueRepo: createMockRepo('open') });

    await assert.rejects(
      () =>
        service.transitionStatus(
          ISSUE_ID,
          { status: 'acknowledged' },
          { id: OWNER_ID, role: 'citizen' }
        ),
      ForbiddenError
    );

    // Jumping directly from 'open' to 'resolved' violates state machine
    assert.equal(ALLOWED_TRANSITIONS.open.includes('resolved'), false);
    await assert.rejects(
      () =>
        service.transitionStatus(
          ISSUE_ID,
          { status: 'resolved' },
          { id: MOD_ID, role: 'moderator' }
        ),
      ConflictError
    );
  });

  it('sets resolvedAt when transitioning to resolved and clears it on reopen', async () => {
    const repo = createMockRepo('in_progress');
    const service = createIssueService({ issueRepo: repo });

    const resolved = await service.transitionStatus(
      ISSUE_ID,
      { status: 'resolved', note: 'Repaired signal controller' },
      { id: MOD_ID, role: 'moderator' }
    );
    assert.equal(resolved.status, 'resolved');
    assert.ok(resolved.resolved_at instanceof Date);

    const reopened = await service.transitionStatus(
      ISSUE_ID,
      { status: 'open', note: 'Fault returned after rain' },
      { id: MOD_ID, role: 'moderator' }
    );
    assert.equal(reopened.status, 'open');
    assert.equal(reopened.resolved_at, null);
  });

  it('throws NotFoundError when issue does not exist', async () => {
    const service = createIssueService({ issueRepo: createMockRepo() });
    await assert.rejects(
      () =>
        service.transitionStatus(
          '550e8400-e29b-41d4-a716-446655440999',
          { status: 'acknowledged' },
          { id: MOD_ID, role: 'moderator' }
        ),
      NotFoundError
    );
  });
});
