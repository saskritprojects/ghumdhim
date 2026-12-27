import User from '../../models/User.js';
import { emitToUser, emitToUsers } from '../../utils/realtime.js';

export async function publishOfferChange(offer) {
  if (!offer) return;
  const payload = {
    offerId: String(offer._id || offer.id || ''),
    status: offer.status || '',
    owner: String(offer.owner?._id || offer.owner || ''),
  };
  if (payload.owner) {
    emitToUser(payload.owner, 'offer:updated', payload);
    emitToUser(payload.owner, 'sidebar:update', { type: 'offer' });
  }
  try {
    const admins = await User.find({ role: 'admin' }).select('_id').lean();
    const adminIds = admins.map((admin) => admin._id);
    emitToUsers(adminIds, 'offer:updated', payload);
    emitToUsers(adminIds, 'sidebar:update', { type: 'offer' });
  } catch {
    /* non-blocking */
  }
}
