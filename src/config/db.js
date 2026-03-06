const { Pool } = require('pg');
const logger   = require('../utils/logger');

const pool = new Pool({
  host:     process.env.DB_HOST     || 'localhost',
  port:     parseInt(process.env.DB_PORT) || 5432,
  database: process.env.DB_NAME     || 'freshdrop',
  user:     process.env.DB_USER     || 'postgres',
  password: process.env.DB_PASSWORD || '',
  max: 20,
  idleTimeoutMillis: 30000,
  connectionTimeoutMillis: 2000,
});

pool.on('error', (err) => logger.error('Erreur PostgreSQL pool: ' + err.message));

const query = async (text, params) => {
  const start = Date.now();
  const res   = await pool.query(text, params);
  logger.debug('SQL [' + (Date.now()-start) + 'ms] ' + text.substring(0,80));
  return res;
};

module.exports = { pool, query };
