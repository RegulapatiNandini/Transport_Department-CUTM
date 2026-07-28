// GPS position logs per vehicle (simulated telemetry).
const { DataTypes } = require('sequelize');
const { sequelize } = require('../config/db');
const { defineModel } = require('../utils/baseModel');

const GpsLog = defineModel(sequelize, 'GpsLog', {
  vehicleCode: { type: DataTypes.STRING, defaultValue: '' },
  vehicleNumber: { type: DataTypes.STRING, defaultValue: '' },
  latitude: { type: DataTypes.DOUBLE, defaultValue: 0 },
  longitude: { type: DataTypes.DOUBLE, defaultValue: 0 },
  speed: { type: DataTypes.DOUBLE, defaultValue: 0 },
  heading: { type: DataTypes.DOUBLE, defaultValue: 0 },
  timestamp: { type: DataTypes.DATE, defaultValue: DataTypes.NOW },
});

module.exports = GpsLog;
