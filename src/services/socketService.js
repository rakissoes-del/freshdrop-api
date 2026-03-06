const { Server } = require('socket.io');
const jwt = require('jsonwebtoken');
const logger = require('../utils/logger');

let io;

const initSocket = (server) => {
  io = new Server(server, {
    cors: { origin: process.env.CLIENT_URL || 'http://localhost:3000', credentials: true },
  });

  // Authentification WebSocket via token JWT
  io.use((socket, next) => {
    const token = socket.handshake.auth.token;
    if (!token) return next(new Error('Token manquant'));
    try {
      socket.user = jwt.verify(token, process.env.JWT_SECRET);
      next();
    } catch {
      next(new Error('Token invalide'));
    }
  });

  io.on('connection', (socket) => {
    const { id, role } = socket.user;
    logger.info(`Socket connecté: user ${id} [${role}]`);

    // Les admins rejoignent la room 'admins'
    if (role === 'admin') socket.join('admins');

    // Client suit une commande spécifique
    socket.on('track_order', (orderId) => {
      socket.join(`order_${orderId}`);
      logger.debug(`User ${id} suivi commande ${orderId}`);
    });

    // Livreur envoie sa position
    socket.on('position_update', ({ latitude, longitude, orderId }) => {
      if (role !== 'livreur') return;
      io.to(`order_${orderId}`).emit('livreur_position', {
        latitude, longitude,
        updatedAt: new Date(),
      });
    });

    socket.on('disconnect', () => {
      logger.debug(`Socket déconnecté: user ${id}`);
    });
  });

  return io;
};

const getIO = () => io;

module.exports = { initSocket, getIO };
