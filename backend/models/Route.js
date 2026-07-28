// Transport routes with source/destination, assigned bus & driver, and fees.
const { DataTypes } = require('sequelize');
const { sequelize } = require('../config/db');
const { defineModel } = require('../utils/baseModel');

const Route = defineModel(sequelize, 'Route', {
  routeNumber: { type: DataTypes.STRING, allowNull: false },
  routeName: { type: DataTypes.STRING, defaultValue: '' },
  source: { type: DataTypes.STRING, defaultValue: '' },
  destination: { type: DataTypes.STRING, defaultValue: 'Campus' },
  distance: { type: DataTypes.DOUBLE, defaultValue: 0 },
  estimatedTime: { type: DataTypes.STRING, defaultValue: '' },
  assignedVehicleCode: { type: DataTypes.STRING, defaultValue: '' },
  assignedVehicle: { type: DataTypes.STRING, defaultValue: '' },
  assignedDriverCode: { type: DataTypes.STRING, defaultValue: '' },
  assignedDriver: { type: DataTypes.STRING, defaultValue: '' },
  seatingCapacity: { type: DataTypes.INTEGER, defaultValue: 0 },
  fee: { type: DataTypes.DOUBLE, defaultValue: 0 },
  feeText: { type: DataTypes.STRING, defaultValue: '' },
  stopsCount: { type: DataTypes.INTEGER, defaultValue: 0 },
  status: { type: DataTypes.STRING, defaultValue: 'Active' },
  direction: { type: DataTypes.STRING, defaultValue: '' },
  capacity: { type: DataTypes.INTEGER, defaultValue: 0 },
  scheduleDays: { type: DataTypes.STRING, defaultValue: '' },
  departureTime: { type: DataTypes.STRING, defaultValue: '' },
});

module.exports = Route;
