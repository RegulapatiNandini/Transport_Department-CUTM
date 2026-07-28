// Audit trail of write operations.
const { DataTypes } = require('sequelize');
const { sequelize } = require('../config/db');
const { defineModel } = require('../utils/baseModel');

const AuditLog = defineModel(sequelize, 'AuditLog', {
  actorEmail: { type: DataTypes.STRING, defaultValue: '' },
  actorRole: { type: DataTypes.STRING, defaultValue: '' },
  action: { type: DataTypes.STRING, defaultValue: '' },
  entity: { type: DataTypes.STRING, defaultValue: '' },
  entityId: { type: DataTypes.STRING, defaultValue: '' },
  details: { type: DataTypes.TEXT, defaultValue: '' },
  ip: { type: DataTypes.STRING, defaultValue: '' },
  at: { type: DataTypes.DATE, defaultValue: DataTypes.NOW },
});

module.exports = AuditLog;
