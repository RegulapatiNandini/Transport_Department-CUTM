// Maintenance / service records per vehicle.
const { DataTypes } = require('sequelize');
const { sequelize } = require('../config/db');
const { defineModel } = require('../utils/baseModel');

const Maintenance = defineModel(sequelize, 'Maintenance', {
  vehicleCode: { type: DataTypes.STRING, defaultValue: '' },
  vehicleNumber: { type: DataTypes.STRING, defaultValue: '' },
  serviceDate: { type: DataTypes.STRING, defaultValue: '' },
  description: { type: DataTypes.TEXT, defaultValue: '' },
  workshop: { type: DataTypes.STRING, defaultValue: '' },
  parts: { type: DataTypes.DOUBLE, defaultValue: 0 },
  labour: { type: DataTypes.DOUBLE, defaultValue: 0 },
  totalCost: { type: DataTypes.DOUBLE, defaultValue: 0 },
  nextService: { type: DataTypes.STRING, defaultValue: '' },
  technician: { type: DataTypes.STRING, defaultValue: '' },
  category: { type: DataTypes.STRING, defaultValue: '' },
  status: { type: DataTypes.STRING, defaultValue: 'Completed' },
});

module.exports = Maintenance;
