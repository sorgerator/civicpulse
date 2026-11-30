import { issueService } from '../services/issueService.js';

export const issueController = {
  async list(req, res, next) {
    try {
      const result = await issueService.listIssues(req.query, req.user);
      res.status(200).json(result);
    } catch (err) {
      next(err);
    }
  },

  async getById(req, res, next) {
    try {
      const issue = await issueService.getIssueById(req.params.id, req.user);
      res.status(200).json({ issue });
    } catch (err) {
      next(err);
    }
  },

  async create(req, res, next) {
    try {
      const issue = await issueService.createIssue(req.body, req.user);
      res.status(201).json({ issue });
    } catch (err) {
      next(err);
    }
  },

  async update(req, res, next) {
    try {
      const issue = await issueService.updateIssue(req.params.id, req.body, req.user);
      res.status(200).json({ issue });
    } catch (err) {
      next(err);
    }
  },

  async remove(req, res, next) {
    try {
      await issueService.deleteIssue(req.params.id, req.user);
      res.status(204).send();
    } catch (err) {
      next(err);
    }
  },

  async toggleUpvote(req, res, next) {
    try {
      const result = await issueService.toggleUpvote(req.params.id, req.user);
      res.status(200).json(result);
    } catch (err) {
      next(err);
    }
  },

  async transitionStatus(req, res, next) {
    try {
      const issue = await issueService.transitionStatus(req.params.id, req.body, req.user);
      res.status(200).json({ issue });
    } catch (err) {
      next(err);
    }
  },
};
