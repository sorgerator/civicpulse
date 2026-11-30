import { issueRepository } from '../repositories/issueRepository.js';
import { ConflictError, ForbiddenError, NotFoundError } from '../utils/errors.js';
import {
  assertValidUuid,
  validateCreateIssueInput,
  validateIssueListQuery,
  validateStatusTransitionInput,
  validateUpdateIssueInput,
} from '../utils/validators.js';

/**
 * Explicit civic issue lifecycle state machine.
 */
export const ALLOWED_TRANSITIONS = Object.freeze({
  open: ['acknowledged', 'in_progress', 'rejected'],
  acknowledged: ['in_progress', 'resolved', 'rejected'],
  in_progress: ['resolved', 'open', 'rejected'],
  resolved: ['open'],
  rejected: ['open'],
});

function assertCanModify(issue, user) {
  const isOwner = issue.reporter_id === user.id;
  const isModerator = user.role === 'moderator';
  if (!isOwner && !isModerator) {
    throw new ForbiddenError('Only the issue reporter or a moderator can modify this issue');
  }
}

/**
 * Creates the issue domain service with repository dependency injection.
 */
export function createIssueService({ issueRepo = issueRepository } = {}) {
  return {
    async listIssues(queryParams, currentUser = null) {
      const filters = validateIssueListQuery(queryParams);
      return issueRepo.findAll({
        ...filters,
        currentUserId: currentUser?.id ?? null,
      });
    },

    async getIssueById(id, currentUser = null) {
      assertValidUuid(id, 'issue id');
      const issue = await issueRepo.findByIdWithHistory(id, currentUser?.id ?? null);
      if (!issue) {
        throw new NotFoundError('Issue not found');
      }
      return issue;
    },

    async createIssue(body, currentUser) {
      const data = validateCreateIssueInput(body);
      return issueRepo.createWithHistory({
        ...data,
        reporterId: currentUser.id,
      });
    },

    async updateIssue(id, body, currentUser) {
      assertValidUuid(id, 'issue id');
      const updates = validateUpdateIssueInput(body);
      const existing = await issueRepo.findRawById(id);
      if (!existing) {
        throw new NotFoundError('Issue not found');
      }
      assertCanModify(existing, currentUser);
      return issueRepo.updateById(id, updates, currentUser.id);
    },

    async deleteIssue(id, currentUser) {
      assertValidUuid(id, 'issue id');
      const existing = await issueRepo.findRawById(id);
      if (!existing) {
        throw new NotFoundError('Issue not found');
      }
      assertCanModify(existing, currentUser);
      await issueRepo.deleteById(id);
    },

    async toggleUpvote(id, currentUser) {
      assertValidUuid(id, 'issue id');
      return issueRepo.toggleUpvote(id, currentUser.id);
    },

    async transitionStatus(id, body, currentUser) {
      assertValidUuid(id, 'issue id');
      if (currentUser.role !== 'moderator') {
        throw new ForbiddenError('Only moderators can change issue status');
      }

      const { status: nextStatus, note } = validateStatusTransitionInput(body);
      const existing = await issueRepo.findRawById(id);
      if (!existing) {
        throw new NotFoundError('Issue not found');
      }

      const allowedNext = ALLOWED_TRANSITIONS[existing.status] || [];
      if (!allowedNext.includes(nextStatus)) {
        throw new ConflictError(
          `Cannot transition issue from "${existing.status}" to "${nextStatus}"`,
          {
            currentStatus: existing.status,
            allowedTransitions: allowedNext,
          }
        );
      }

      const resolvedAt = nextStatus === 'resolved' ? new Date() : null;

      return issueRepo.updateStatusWithHistory({
        issueId: id,
        fromStatus: existing.status,
        toStatus: nextStatus,
        resolvedAt,
        changedBy: currentUser.id,
        note,
      });
    },
  };
}

export const issueService = createIssueService();
