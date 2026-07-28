// Fitness certificates.
const { DataTypes } = require('sequelize');
const { sequelize } = require('../config/db');
const { defineModel } = require('../utils/baseModel');

const Fitness = defineModel(sequelize, 'Fitness', {
  vehicleCode: { type: DataTypes.STRING, defaultValue: '' },
  vehicleNumber: { type: DataTypes.STRING, defaultValue: '' },
  certificateNumber: { type: DataTypes.STRING, defaultValue: '' },
  issueDate: { type: DataTypes.STRING, defaultValue: '' },
  expiryDate: { type: DataTypes.STRING, defaultValue: '' },
  status: { type: DataTypes.STRING, defaultValue: 'Valid' },
  documentUrl: { type: DataTypes.STRING, defaultValue: '' },
});

module.exports = Fitness;
