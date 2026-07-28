// MySQL connection helper (Sequelize). Connects once and logs status. The
// whole app shares a single connection pool.
const { Sequelize, DataTypes, Op } = require('sequelize');
const config = require('./env');
const logger = require('../utils/logger');

const sequelize = new Sequelize(
  config.mysqlDatabase,
  config.mysqlUser,
  config.mysqlPassword,
  {
    host: config.mysqlHost,
    port: config.mysqlPort,
    dialect: 'mysql',
    logging: false, // set to console.log for SQL debug
    pool: {
      max: 10,
      min: 0,
      acquire: 30000,
      idle: 10000,
    },
    define: {
      timestamps: true,
      underscored: false,
    },
  }
);

async function connectDB() {
  try {
    await sequelize.authenticate();
    logger.info(`MySQL connected: ${config.mysqlUser}@${config.mysqlHost}:${config.mysqlPort}/${config.mysqlDatabase}`);
    return sequelize;
  } catch (err) {
    logger.error(
      `Could not connect to MySQL at ${config.mysqlHost}:${config.mysqlPort}/${config.mysqlDatabase}\n` +
        `  -> Is MySQL server running and database created?\n` +
        `  Original error: ${err.message}`
    );
    throw err;
  }
}

module.exports = { sequelize, connectDB, DataTypes, Op };
