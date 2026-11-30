import { checkHealth } from '../config/db.js';
import { config } from '../config/env.js';
import { ALLOWED_TRANSITIONS } from '../services/issueService.js';
import { CATEGORIES, SEVERITIES, STATUSES } from '../utils/validators.js';

export const systemController = {
  async health(_req, res, next) {
    try {
      const db = await checkHealth();
      res.status(200).json({
        status: 'ok',
        uptimeSeconds: Math.floor(process.uptime()),
        database: db,
      });
    } catch (err) {
      next(err);
    }
  },

  publicConfig(_req, res) {
    res.status(200).json({
      city: config.city,
      demoMode: config.demoMode,
      taxonomy: {
        categories: CATEGORIES,
        statuses: STATUSES,
        severities: SEVERITIES,
        allowedTransitions: ALLOWED_TRANSITIONS,
      },
    });
  },
};
