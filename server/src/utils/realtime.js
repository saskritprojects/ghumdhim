let io = null;

export function bindIo(serverIo) {
  io = serverIo;
}

export function emitToUser(userId, event, payload) {
  if (!io || !userId) return;
  io.to(`user:${String(userId)}`).emit(event, payload);
}

export function emitToUsers(userIds, event, payload) {
  if (!io || !Array.isArray(userIds)) return;
  userIds.forEach((userId) => emitToUser(userId, event, payload));
}

export function emitSidebar(userId, payload = {}) {
  emitToUser(userId, 'sidebar:update', payload);
}
