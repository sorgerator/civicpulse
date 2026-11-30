import { ValidationError } from './errors.js';

export const CATEGORIES = Object.freeze([
  'roads',
  'lighting',
  'waste',
  'transit',
  'parks',
  'water',
  'other',
]);

export const STATUSES = Object.freeze([
  'open',
  'acknowledged',
  'in_progress',
  'resolved',
  'rejected',
]);

export const SEVERITIES = Object.freeze(['low', 'medium', 'high', 'critical']);

export const SORT_OPTIONS = Object.freeze(['newest', 'upvotes', 'severity']);

const UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export function isUuid(value) {
  return typeof value === 'string' && UUID_REGEX.test(value);
}

export function assertValidUuid(value, fieldName = 'id') {
  if (!isUuid(value)) {
    throw new ValidationError(`Invalid ${fieldName} format`, [
      { field: fieldName, message: `${fieldName} must be a valid UUID` },
    ]);
  }
}

function cleanString(value) {
  return typeof value === 'string' ? value.trim() : '';
}

function throwIfErrors(errors) {
  if (errors.length > 0) {
    throw new ValidationError('Please check the submitted fields', errors);
  }
}

export function validateRegisterInput(body = {}) {
  const errors = [];
  const name = cleanString(body.name);
  const email = cleanString(body.email).toLowerCase();
  const password = typeof body.password === 'string' ? body.password : '';

  if (name.length < 2 || name.length > 100) {
    errors.push({ field: 'name', message: 'Name must be between 2 and 100 characters' });
  }
  if (!EMAIL_REGEX.test(email) || email.length > 255) {
    errors.push({ field: 'email', message: 'Enter a valid email address' });
  }
  if (password.length < 8 || password.length > 128) {
    errors.push({ field: 'password', message: 'Password must be between 8 and 128 characters' });
  }

  throwIfErrors(errors);
  return { name, email, password };
}

export function validateLoginInput(body = {}) {
  const errors = [];
  const email = cleanString(body.email).toLowerCase();
  const password = typeof body.password === 'string' ? body.password : '';

  if (!EMAIL_REGEX.test(email)) {
    errors.push({ field: 'email', message: 'Enter a valid email address' });
  }
  if (!password) {
    errors.push({ field: 'password', message: 'Password is required' });
  }

  throwIfErrors(errors);
  return { email, password };
}

function validateCoordinate(value, min, max, field, label, errors) {
  const num = typeof value === 'number' ? value : Number.parseFloat(value);
  if (!Number.isFinite(num) || num < min || num > max) {
    errors.push({ field, message: `${label} must be between ${min} and ${max}` });
    return null;
  }
  return Number(num.toFixed(6));
}

export function validateCreateIssueInput(body = {}) {
  const errors = [];
  const title = cleanString(body.title);
  const description = cleanString(body.description);
  const category = cleanString(body.category);
  const severity = cleanString(body.severity || 'medium');
  const neighborhood = cleanString(body.neighborhood);

  if (title.length < 5 || title.length > 140) {
    errors.push({ field: 'title', message: 'Title must be between 5 and 140 characters' });
  }
  if (description.length < 10 || description.length > 2000) {
    errors.push({
      field: 'description',
      message: 'Description must be between 10 and 2000 characters',
    });
  }
  if (!CATEGORIES.includes(category)) {
    errors.push({ field: 'category', message: `Category must be one of: ${CATEGORIES.join(', ')}` });
  }
  if (!SEVERITIES.includes(severity)) {
    errors.push({ field: 'severity', message: `Severity must be one of: ${SEVERITIES.join(', ')}` });
  }
  if (neighborhood.length < 2 || neighborhood.length > 80) {
    errors.push({
      field: 'neighborhood',
      message: 'Neighborhood must be between 2 and 80 characters',
    });
  }

  const latitude = validateCoordinate(body.latitude, -90, 90, 'latitude', 'Latitude', errors);
  const longitude = validateCoordinate(body.longitude, -180, 180, 'longitude', 'Longitude', errors);

  throwIfErrors(errors);
  return {
    title,
    description,
    category,
    severity,
    neighborhood,
    latitude,
    longitude,
  };
}

export function validateUpdateIssueInput(body = {}) {
  const errors = [];
  const updates = {};

  if (body.title !== undefined) {
    const title = cleanString(body.title);
    if (title.length < 5 || title.length > 140) {
      errors.push({ field: 'title', message: 'Title must be between 5 and 140 characters' });
    } else {
      updates.title = title;
    }
  }

  if (body.description !== undefined) {
    const description = cleanString(body.description);
    if (description.length < 10 || description.length > 2000) {
      errors.push({
        field: 'description',
        message: 'Description must be between 10 and 2000 characters',
      });
    } else {
      updates.description = description;
    }
  }

  if (body.category !== undefined) {
    const category = cleanString(body.category);
    if (!CATEGORIES.includes(category)) {
      errors.push({
        field: 'category',
        message: `Category must be one of: ${CATEGORIES.join(', ')}`,
      });
    } else {
      updates.category = category;
    }
  }

  if (body.severity !== undefined) {
    const severity = cleanString(body.severity);
    if (!SEVERITIES.includes(severity)) {
      errors.push({
        field: 'severity',
        message: `Severity must be one of: ${SEVERITIES.join(', ')}`,
      });
    } else {
      updates.severity = severity;
    }
  }

  if (body.neighborhood !== undefined) {
    const neighborhood = cleanString(body.neighborhood);
    if (neighborhood.length < 2 || neighborhood.length > 80) {
      errors.push({
        field: 'neighborhood',
        message: 'Neighborhood must be between 2 and 80 characters',
      });
    } else {
      updates.neighborhood = neighborhood;
    }
  }

  if (body.latitude !== undefined) {
    const latitude = validateCoordinate(body.latitude, -90, 90, 'latitude', 'Latitude', errors);
    if (latitude !== null) updates.latitude = latitude;
  }

  if (body.longitude !== undefined) {
    const longitude = validateCoordinate(
      body.longitude,
      -180,
      180,
      'longitude',
      'Longitude',
      errors
    );
    if (longitude !== null) updates.longitude = longitude;
  }

  if (Object.keys(updates).length === 0 && errors.length === 0) {
    errors.push({ field: 'body', message: 'At least one editable field must be provided' });
  }

  throwIfErrors(errors);
  return updates;
}

export function validateStatusTransitionInput(body = {}) {
  const errors = [];
  const status = cleanString(body.status);
  const note = body.note !== undefined ? cleanString(body.note) : null;

  if (!STATUSES.includes(status)) {
    errors.push({ field: 'status', message: `Status must be one of: ${STATUSES.join(', ')}` });
  }
  if (note !== null && note.length > 500) {
    errors.push({ field: 'note', message: 'Note cannot exceed 500 characters' });
  }

  throwIfErrors(errors);
  return { status, note: note || null };
}

export function validateIssueListQuery(query = {}) {
  const status = cleanString(query.status);
  const category = cleanString(query.category);
  const severity = cleanString(query.severity);
  const neighborhood = cleanString(query.neighborhood);
  const q = cleanString(query.q);
  const sort = cleanString(query.sort || 'newest');

  const rawLimit = Number.parseInt(query.limit ?? '50', 10);
  const rawOffset = Number.parseInt(query.offset ?? '0', 10);

  const limit = Number.isFinite(rawLimit) ? Math.min(Math.max(rawLimit, 1), 100) : 50;
  const offset = Number.isFinite(rawOffset) ? Math.max(rawOffset, 0) : 0;

  return {
    status: STATUSES.includes(status) ? status : undefined,
    category: CATEGORIES.includes(category) ? category : undefined,
    severity: SEVERITIES.includes(severity) ? severity : undefined,
    neighborhood: neighborhood || undefined,
    q: q ? q.slice(0, 100) : undefined,
    sort: SORT_OPTIONS.includes(sort) ? sort : 'newest',
    limit,
    offset,
  };
}
