import { Router } from 'express';
import { requireAuth, loadUser, optionalAuth } from '../utils/auth.js';
import { getAssistant } from '../services/ai/index.js';
import {
  getGeminiConfig,
  getGeminiQuotaHints,
  isGeminiConfigured,
} from '../services/ai/geminiClient.js';
import {
  generateListingCopy,
  listingCopyStatus,
} from '../services/ai/geminiListingCopy.js';

const router = Router();

router.get('/status', optionalAuth, async (_req, res) => {
  const assistant = getAssistant();
  const { model } = getGeminiConfig();
  res.json({
    provider: assistant.name,
    ready: true,
    geminiConfigured: isGeminiConfigured(),
    model: isGeminiConfigured() ? model : null,
    quota: getGeminiQuotaHints(),
    listingCopy: listingCopyStatus(),
  });
});

router.post('/chat', optionalAuth, async (req, res) => {
  try {
    const assistant = getAssistant();
    const result = await assistant.chat({
      message: req.body.message,
      context: req.body.context || {},
      history: Array.isArray(req.body.history) ? req.body.history : [],
    });
    res.json({ ...result, provider: result.provider || assistant.name });
  } catch (error) {
    console.error('AI chat failed:', error.message);
    res.status(error.status || 500).json({
      message: error.message || 'Assistant failed',
    });
  }
});

router.post('/listing-copy', requireAuth, loadUser, async (req, res) => {
  try {
    const entityType = String(req.body.entityType || '').trim();
    const result = await generateListingCopy({
      entityType,
      fields: req.body.fields,
      draft: req.body.draft || {},
      userRole: req.user.role,
    });
    res.json(result);
  } catch (error) {
    console.error('Listing copy failed:', error.message);
    res.status(error.status || 500).json({
      message: error.message || 'Could not generate listing copy',
    });
  }
});

export default router;
