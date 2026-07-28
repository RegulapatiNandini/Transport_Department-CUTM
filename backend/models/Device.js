// Registered scanner device.
const { DataTypes } = require('sequelize');
const { sequelize } = require('../config/db');
const { defineModel } = require('../utils/baseModel');

const Device = defineModel(sequelize, 'Device', {
  deviceName: { type: DataTypes.STRING, defaultValue: '' },
  assignedRouteCode: { type: DataTypes.STRING, defaultValue: '' },
  assignedRouteNumber: { type: DataTypes.STRING, defaultValue: '' },
  apiKeyHash: { type: DataTypes.STRING, defaultValue: '' },
  apiKeyLast4: { type: DataTypes.STRING, defaultValue: '' },
  platform: { type: DataTypes.STRING, defaultValue: 'web' },
  appVersion: { type: DataTypes.STRING, defaultValue: '' },
  lastSeenAt: { type: DataTypes.DATE, defaultValue: null },
  isActive: { type: DataTypes.BOOLEAN, defaultValue: true },
  registeredBy: { type: DataTypes.STRING, defaultValue: '' },
  registeredAt: { type: DataTypes.DATE, defaultValue: DataTypes.NOW },
});

module.exports = Device;
