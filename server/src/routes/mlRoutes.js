import { Router } from 'express';
import {
  checkMlServiceHealth,
  isMlServiceConfigured,
} from '../services/planning/mlServiceClient.js';
import { isMlModelLoaded, getModelMeta } from '../services/planning/mlDestinationModel.js';
import { isModelLoaded } from '../services/planning/mlModel.js';

const router = Router();

/** GET /api/ml/health — local JSON models + optional Python service status */
router.get('/health', async (_req, res) => {
  const service = await checkMlServiceHealth();
  res.json({
    ok: true,
    localModels: {
      destination: isMlModelLoaded(),
      hotel: isModelLoaded('hotel_classifier'),
      guide: isModelLoaded('guide_classifier'),
      activity: isModelLoaded('activity_classifier'),
      destinationMeta: getModelMeta(),
    },
    pythonService: {
      configured: isMlServiceConfigured(),
      ...service,
    },
  });
});

export default router;
