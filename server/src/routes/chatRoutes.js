import { Router } from 'express';
import Conversation from '../models/Conversation.js';
import Message from '../models/Message.js';
import Hotel from '../models/Hotel.js';
import Guide from '../models/Guide.js';
import Activity from '../models/Activity.js';
import Package from '../models/Package.js';
import Notification from '../models/Notification.js';
import { requireAuth, loadUser } from '../utils/auth.js';

const router = Router();
router.use(requireAuth, loadUser);

router.get('/conversations', async (req, res) => {
  try {
    const filter =
      req.user.role === 'tourist'
        ? { tourist: req.user._id }
        : { provider: req.user._id };
    const items = await Conversation.find(filter)
      .populate('tourist', 'name avatar nationality location interests travelStyle')
      .populate('provider', 'name avatar businessName')
      .populate('hotel', 'name slug latitude longitude location')
      .populate('guide', 'name slug meetingPointDefault latitude longitude location')
      .populate('activity', 'name slug latitude longitude location')
      .populate('package', 'name slug location')
      .sort({ lastMessageAt: -1 })
      .lean();
    res.json({ items });
  } catch {
    res.status(500).json({ message: 'Could not load conversations' });
  }
});

router.post('/conversations', async (req, res) => {
  try {
    if (req.user.role !== 'tourist') {
      return res.status(403).json({ message: 'Tourists start conversations' });
    }

    const { hotelId, guideId, activityId, packageId } = req.body;
    let provider;
    let providerRole;
    let hotel = null;
    let guide = null;
    let activity = null;
    let packageItem = null;

    if (hotelId) {
      hotel = await Hotel.findById(hotelId);
      if (!hotel?.owner) {
        return res.status(400).json({ message: 'Hotel has no chat provider yet' });
      }
      provider = hotel.owner;
      providerRole = 'hotel';
    } else if (guideId) {
      guide = await Guide.findById(guideId);
      if (!guide?.owner) {
        return res.status(400).json({ message: 'Guide has no chat provider yet' });
      }
      provider = guide.owner;
      providerRole = 'guide';
    } else if (activityId) {
      activity = await Activity.findById(activityId);
      if (!activity?.owner) {
        return res.status(400).json({ message: 'Activity has no chat provider yet' });
      }
      provider = activity.owner;
      providerRole = 'activity';
    } else if (packageId) {
      packageItem = await Package.findById(packageId);
      if (!packageItem?.owner) {
        return res.status(400).json({ message: 'Package has no chat provider yet' });
      }
      provider = packageItem.owner;
      providerRole = 'activity';
    } else {
      return res.status(400).json({
        message: 'hotelId, guideId, activityId, or packageId required',
      });
    }

    let conversation = await Conversation.findOne({
      tourist: req.user._id,
      provider,
      hotel: hotel?._id || null,
      guide: guide?._id || null,
      activity: activity?._id || null,
      package: packageItem?._id || null,
    });

    if (!conversation) {
      conversation = await Conversation.create({
        tourist: req.user._id,
        provider,
        providerRole,
        hotel: hotel?._id || null,
        guide: guide?._id || null,
        activity: activity?._id || null,
        package: packageItem?._id || null,
      });
    }

    res.status(201).json({ conversation });
  } catch (error) {
    res.status(500).json({ message: error.message || 'Could not start chat' });
  }
});

router.get('/conversations/:id/messages', async (req, res) => {
  try {
    const conversation = await Conversation.findById(req.params.id);
    if (!conversation) return res.status(404).json({ message: 'Not found' });
    const uid = String(req.user._id);
    if (
      String(conversation.tourist) !== uid &&
      String(conversation.provider) !== uid &&
      req.user.role !== 'admin'
    ) {
      return res.status(403).json({ message: 'Forbidden' });
    }

    const messages = await Message.find({ conversation: conversation._id })
      .sort({ createdAt: 1 })
      .limit(500)
      .lean();

    if (String(conversation.tourist) === uid) {
      conversation.touristUnread = 0;
    } else if (String(conversation.provider) === uid) {
      conversation.providerUnread = 0;
    }
    await conversation.save();

    await Message.updateMany(
      {
        conversation: conversation._id,
        sender: { $ne: req.user._id },
        readAt: null,
      },
      { readAt: new Date() }
    );

    res.json({ messages, conversation });
  } catch {
    res.status(500).json({ message: 'Could not load messages' });
  }
});

router.post('/conversations/:id/messages', async (req, res) => {
  try {
    const conversation = await Conversation.findById(req.params.id);
    if (!conversation) return res.status(404).json({ message: 'Not found' });
    const uid = String(req.user._id);
    const isTourist = String(conversation.tourist) === uid;
    const isProvider = String(conversation.provider) === uid;
    if (!isTourist && !isProvider) {
      return res.status(403).json({ message: 'Forbidden' });
    }
    const body = String(
      req.body.body || req.body.text || req.body.message || ''
    ).trim();
    if (!body) return res.status(400).json({ message: 'Message required' });

    const message = await Message.create({
      conversation: conversation._id,
      sender: req.user._id,
      body,
    });

    conversation.lastMessageAt = new Date();
    if (isTourist) conversation.providerUnread += 1;
    else conversation.touristUnread += 1;
    await conversation.save();

    const recipient = isTourist ? conversation.provider : conversation.tourist;
    const providerChatLink =
      conversation.providerRole === 'hotel'
        ? '/hotel/chat'
        : conversation.providerRole === 'activity'
          ? '/provider/chat'
          : '/guide/chat';
    await Notification.notify(recipient, {
      title: 'New chat message',
      message: body.slice(0, 120),
      type: 'chat',
      link: isTourist ? providerChatLink : '/tourist/chat',
    });

    // Emit via socket if available
    const io = req.app.get('io');
    if (io) {
      io.to(`user:${recipient}`).emit('chat:message', {
        conversationId: conversation._id,
        message,
      });
      io.to(`conversation:${conversation._id}`).emit('chat:message', {
        conversationId: conversation._id,
        message,
      });
    }

    res.status(201).json({ message });
  } catch (error) {
    res.status(500).json({ message: error.message || 'Send failed' });
  }
});

export default router;
