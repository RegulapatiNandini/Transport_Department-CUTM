// Signed QR code metadata per employee.
const { DataTypes } = require('sequelize');
const { sequelize } = require('../config/db');
const { defineModel } = require('../utils/baseModel');

const QrCode = defineModel(sequelize, 'QrCode', {
  employeeId: { type: DataTypes.STRING, allowNull: false },
  employeeName: { type: DataTypes.STRING, defaultValue: '' },
  department: { type: DataTypes.STRING, defaultValue: '' },
  payloadVersion: { type: DataTypes.INTEGER, defaultValue: 1 },
  signature: { type: DataTypes.STRING, defaultValue: '' },
  payload: { type: DataTypes.TEXT, defaultValue: '' },
  status: { type: DataTypes.STRING, defaultValue: 'active' },
  generatedAt: { type: DataTypes.DATE, defaultValue: DataTypes.NOW },
  generatedBy: { type: DataTypes.STRING, defaultValue: '' },
  revokedAt: { type: DataTypes.DATE, defaultValue: null },
  revokedBy: { type: DataTypes.STRING, defaultValue: '' },
  revocationReason: { type: DataTypes.TEXT, defaultValue: '' },
  printStatus: { type: DataTypes.STRING, defaultValue: 'pending' },
});

module.exports = QrCode;
