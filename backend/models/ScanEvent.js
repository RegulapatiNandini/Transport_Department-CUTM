// Core attendance table — one row per boarding/alighting scan.
const { DataTypes } = require('sequelize');
const { sequelize } = require('../config/db');
const { defineModel } = require('../utils/baseModel');

const ScanEvent = defineModel(sequelize, 'ScanEvent', {
  eventId: { type: DataTypes.STRING, allowNull: false, unique: true },
  employeeId: { type: DataTypes.STRING, defaultValue: '' },
  employeeName: { type: DataTypes.STRING, defaultValue: '' },
  department: { type: DataTypes.STRING, defaultValue: '' },
  qrCode: { type: DataTypes.STRING, defaultValue: '' },
  deviceCode: { type: DataTypes.STRING, defaultValue: '' },
  routeCode: { type: DataTypes.STRING, defaultValue: '' },
  routeNumber: { type: DataTypes.STRING, defaultValue: '' },
  stopCode: { type: DataTypes.STRING, defaultValue: '' },
  stopName: { type: DataTypes.STRING, defaultValue: '' },
  eventType: { type: DataTypes.STRING, defaultValue: 'board' },
  scanLat: { type: DataTypes.DOUBLE, defaultValue: null },
  scanLng: { type: DataTypes.DOUBLE, defaultValue: null },
  scannedAt: { type: DataTypes.DATE, defaultValue: DataTypes.NOW },
  receivedAt: { type: DataTypes.DATE, defaultValue: DataTypes.NOW },
  offlineBatch: { type: DataTypes.BOOLEAN, defaultValue: false },
  isValid: { type: DataTypes.BOOLEAN, defaultValue: true },
  invalidReason: { type: DataTypes.STRING, defaultValue: '' },
  distanceM: { type: DataTypes.DOUBLE, defaultValue: null },
  rawPayload: { type: DataTypes.JSON, defaultValue: null },
});

module.exports = ScanEvent;
