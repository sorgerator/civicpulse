import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  isUuid,
  validateCreateIssueInput,
  validateIssueListQuery,
  validateRegisterInput,
  validateStatusTransitionInput,
  validateUpdateIssueInput,
} from '../src/utils/validators.js';
import { ValidationError } from '../src/utils/errors.js';

describe('validators', () => {
  it('validates registration input and normalizes email', () => {
    const result = validateRegisterInput({
      name: '  Tarik Sorguč  ',
      email: '  Tarik@Example.COM ',
      password: 'Password123!',
    });
    assert.equal(result.name, 'Tarik Sorguč');
    assert.equal(result.email, 'tarik@example.com');
  });

  it('rejects weak passwords and invalid emails', () => {
    assert.throws(
      () => validateRegisterInput({ name: 'A', email: 'bad', password: '123' }),
      (err) => err instanceof ValidationError && err.details.length === 3
    );
  });

  it('validates issue creation coordinates and categories', () => {
    const valid = validateCreateIssueInput({
      title: 'Broken curb ramp at Marijin Dvor',
      description: 'Concrete curb edge crumbled making wheelchair access difficult.',
      category: 'roads',
      severity: 'high',
      neighborhood: 'Marijin Dvor',
      latitude: 43.8559123,
      longitude: 18.4071123,
    });
    assert.equal(valid.latitude, 43.855912);
    assert.equal(valid.longitude, 18.407112);

    assert.throws(
      () =>
        validateCreateIssueInput({
          title: 'Hi',
          description: 'Too short',
          category: 'spaceship',
          neighborhood: 'X',
          latitude: 120,
          longitude: -200,
        }),
      (err) => err instanceof ValidationError && err.details.length >= 4
    );
  });

  it('requires at least one field on issue partial update', () => {
    assert.throws(() => validateUpdateIssueInput({}), ValidationError);
    const partial = validateUpdateIssueInput({ title: 'Updated streetlight report' });
    assert.deepEqual(partial, { title: 'Updated streetlight report' });
  });

  it('validates status transition input and list query clamping', () => {
    const transition = validateStatusTransitionInput({ status: 'in_progress', note: ' Crew sent ' });
    assert.deepEqual(transition, { status: 'in_progress', note: 'Crew sent' });

    const query = validateIssueListQuery({ limit: '999', offset: '-10', sort: 'invalid' });
    assert.equal(query.limit, 100);
    assert.equal(query.offset, 0);
    assert.equal(query.sort, 'newest');
  });

  it('checks UUID format strictly', () => {
    assert.equal(isUuid('550e8400-e29b-41d4-a716-446655440000'), true);
    assert.equal(isUuid('not-a-uuid'), false);
  });
});
