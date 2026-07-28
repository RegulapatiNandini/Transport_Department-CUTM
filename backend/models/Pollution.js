// Pollution Under Control (PUC) certificates.
const { DataTypes } = require('sequelize');
const { sequelize } = require('../config/db');
const { defineModel } = require('../utils/baseModel');

const Pollution = defineModel(sequelize, 'Pollution', {
  vehicleCode: { type: DataTypes.STRING, defaultValue: '' },
  vehicleNumber: { type: DataTypes.STRING, defaultValue: '' },
  certificateNumber: { type: DataTypes.STRING, defaultValue: '' },
  issueDate: { type: DataTypes.STRING, defaultValue: '' },
  expiryDate: { type: DataTypes.STRING, defaultValue: '' },
  documentUrl: { type: DataTypes.STRING, defaultValue: '' },
});

module.exports = Pollution;
