import User from '../models/User.js';
import Notification from '../models/Notification.js';
import { emitToUser } from './realtime.js';

export async function adminIds() {
  const admins = await User.find({ role: 'admin' }).select('_id').lean();
  return admins.map((admin) => admin._id);
}

export async function emitToAdmins(event, payload = {}) {
  const ids = await adminIds();
  ids.forEach((id) => emitToUser(id, event, payload));
}

export async function notifyAdmins({
  title,
  message,
  type = 'system',
  link = '/admin',
  meta = {},
}) {
  const ids = await adminIds();
  await Promise.all(
    ids.map((id) =>
      Notification.notify(id, { title, message, type, link, meta })
    )
  );
}
