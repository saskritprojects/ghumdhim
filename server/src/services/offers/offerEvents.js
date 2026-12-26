import User from '../../models/User.js';
import { emitToUser, emitToUsers } from '../../utils/realtime.js';

export async function publishOfferChange(offer) {
  if (!offer) return;
  const payload = {
    offerId: String(offer._id || offer.id || ''),
    status: offer.status || '',
    owner: String(offer.owner?._id || offer.owner || ''),
  };
  if (payload.owner) emitToUser(payload.owner, 'offer:updated', payload);
  try {
    const admins = await User.find({ role: 'admin' }).select('_id').lean();
    emitToUsers(
      admins.map((admin) => admin._id),
      'offer:updated',
      payload
    );
  } catch {
    /* non-blocking */
  }
}
