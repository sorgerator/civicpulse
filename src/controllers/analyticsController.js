import { analyticsRepository } from '../repositories/analyticsRepository.js';

export const analyticsController = {
  async summary(_req, res, next) {
    try {
      const analytics = await analyticsRepository.getSummary();
      res.status(200).json(analytics);
    } catch (err) {
      next(err);
    }
  },
};
