// Vehicle permits (state / national).
const { DataTypes } = require('sequelize');
const { sequelize } = require('../config/db');
const { defineModel } = require('../utils/baseModel');

const Permit = defineModel(sequelize, 'Permit', {
  vehicleCode: { type: DataTypes.STRING, defaultValue: '' },
  vehicleNumber: { type: DataTypes.STRING, defaultValue: '' },
  permitNumber: { type: DataTypes.STRING, defaultValue: '' },
  permitType: { type: DataTypes.STRING, defaultValue: 'State Permit' },
  state: { type: DataTypes.STRING, defaultValue: 'Andhra Pradesh' },
  issueDate: { type: DataTypes.STRING, defaultValue: '' },
  expiryDate: { type: DataTypes.STRING, defaultValue: '' },
  documentUrl: { type: DataTypes.STRING, defaultValue: '' },
});

module.exports = Permit;
