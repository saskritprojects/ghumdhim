import { Server } from 'socket.io';
import jwt from 'jsonwebtoken';

export function attachSocket(httpServer, app) {
  const clientUrlEnv = process.env.CLIENT_URL;
  const allowedOrigin = clientUrlEnv
    ? (clientUrlEnv.includes(',') ? clientUrlEnv.split(',').map((s) => s.trim().replace(/\/+$/, '')) : clientUrlEnv.trim().replace(/\/+$/, ''))
    : true;

  const io = new Server(httpServer, {
    cors: {
      origin: allowedOrigin,
      methods: ['GET', 'POST'],
      credentials: true,
    },
  });

  io.use((socket, next) => {
    try {
      const token =
        socket.handshake.auth?.token ||
        socket.handshake.query?.token ||
        null;
      if (!token) return next(new Error('Unauthorized'));
      const decoded = jwt.verify(
        token,
        process.env.JWT_SECRET || 'ghumdhim_dev_secret'
      );
      socket.userId = decoded.sub;
      return next();
    } catch {
      return next(new Error('Unauthorized'));
    }
  });

  io.on('connection', (socket) => {
    socket.join(`user:${socket.userId}`);

    socket.on('chat:join', (conversationId) => {
      if (conversationId) socket.join(`conversation:${conversationId}`);
    });

    socket.on('chat:leave', (conversationId) => {
      if (conversationId) socket.leave(`conversation:${conversationId}`);
    });
  });

  app.set('io', io);
  return io;
}
