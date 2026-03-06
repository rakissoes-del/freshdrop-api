require('dotenv').config();
const http   = require('http');
const app    = require('./app');
const { initSocket } = require('./services/socketService');
const logger = require('./utils/logger');

const PORT = process.env.PORT || 5000;
const server = http.createServer(app);

// WebSocket — suivi livreur temps réel
initSocket(server);

server.listen(PORT, () => {
  logger.info(`FreshDrop API demarree port ${PORT} [${process.env.NODE_ENV}]`);
});

process.on('SIGTERM', () => {
  server.close(() => process.exit(0));
});
