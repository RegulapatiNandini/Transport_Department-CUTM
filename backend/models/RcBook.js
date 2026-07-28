// RC Book (Registration Certificate) records.
const { DataTypes } = require('sequelize');
const { sequelize } = require('../config/db');
const { defineModel } = require('../utils/baseModel');

const RcBook = defineModel(sequelize, 'RcBook', {
  vehicleCode: { type: DataTypes.STRING, defaultValue: '' },
  vehicleNumber: { type: DataTypes.STRING, defaultValue: '' },
  registrationNumber: { type: DataTypes.STRING, defaultValue: '' },
  issueDate: { type: DataTypes.STRING, defaultValue: '' },
  expiryDate: { type: DataTypes.STRING, defaultValue: '' },
  documentUrl: { type: DataTypes.STRING, defaultValue: '' },
});

module.exports = RcBook;
