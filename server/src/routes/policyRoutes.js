import { Router } from 'express';
import CancellationPolicy from '../models/CancellationPolicy.js';
import {
  requireAuth,
  loadUser,
  requireRole,
  requireVerifiedProvider,
  blockWritesIfSuspended,
} from '../utils/auth.js';

const router = Router();

router.use(requireAuth, loadUser, requireRole('hotel', 'guide', 'activity'), requireVerifiedProvider, blockWritesIfSuspended);

router.get('/', async (req, res) => {
  try {
    const policies = await CancellationPolicy.find({ owner: req.user._id })
      .sort({ updatedAt: -1 })
      .lean();
    res.json({ message: 'OK', policies });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
});

router.post('/', async (req, res) => {
  try {
    const {
      appliesTo,
      name,
      freeCancellationHours,
      partialRefundRules,
      nonRefundableWithinHours,
      notes,
      isActive,
    } = req.body;

    if (!appliesTo) {
      return res.status(400).json({ message: 'appliesTo is required' });
    }

    const policy = await CancellationPolicy.create({
      owner: req.user._id,
      appliesTo,
      name: name || 'Standard policy',
      freeCancellationHours,
      partialRefundRules,
      nonRefundableWithinHours,
      notes,
      isActive: isActive !== false,
    });

    res.status(201).json({ message: 'Policy created', policy });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
});

router.patch('/:id', async (req, res) => {
  try {
    const policy = await CancellationPolicy.findOne({
      _id: req.params.id,
      owner: req.user._id,
    });
    if (!policy) {
      return res.status(404).json({ message: 'Policy not found' });
    }

    const fields = [
      'name',
      'appliesTo',
      'freeCancellationHours',
      'partialRefundRules',
      'nonRefundableWithinHours',
      'notes',
      'isActive',
    ];
    for (const key of fields) {
      if (req.body[key] !== undefined) policy[key] = req.body[key];
    }
    await policy.save();
    res.json({ message: 'Policy updated', policy });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
});

router.delete('/:id', async (req, res) => {
  try {
    const policy = await CancellationPolicy.findOneAndDelete({
      _id: req.params.id,
      owner: req.user._id,
    });
    if (!policy) {
      return res.status(404).json({ message: 'Policy not found' });
    }
    res.json({ message: 'Policy deleted' });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
});

export default router;
