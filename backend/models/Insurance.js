// Vehicle insurance policies.
const { DataTypes } = require('sequelize');
const { sequelize } = require('../config/db');
const { defineModel } = require('../utils/baseModel');

const Insurance = defineModel(sequelize, 'Insurance', {
  vehicleCode: { type: DataTypes.STRING, defaultValue: '' },
  vehicleNumber: { type: DataTypes.STRING, defaultValue: '' },
  company: { type: DataTypes.STRING, defaultValue: '' },
  policyNumber: { type: DataTypes.STRING, defaultValue: '' },
  coverage: { type: DataTypes.STRING, defaultValue: 'Comprehensive' },
  startDate: { type: DataTypes.STRING, defaultValue: '' },
  expiryDate: { type: DataTypes.STRING, defaultValue: '' },
  premium: { type: DataTypes.DOUBLE, defaultValue: 0 },
  renewalStatus: { type: DataTypes.STRING, defaultValue: 'Active' },
  documentUrl: { type: DataTypes.STRING, defaultValue: '' },
});

module.exports = Insurance;
