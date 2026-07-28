// Historical vehicle<->driver<->route assignments.
const { DataTypes } = require('sequelize');
const { sequelize } = require('../config/db');
const { defineModel } = require('../utils/baseModel');

const VehicleAssignment = defineModel(sequelize, 'VehicleAssignment', {
  vehicleCode: { type: DataTypes.STRING, defaultValue: '' },
  vehicleNumber: { type: DataTypes.STRING, defaultValue: '' },
  driverCode: { type: DataTypes.STRING, defaultValue: '' },
  driver: { type: DataTypes.STRING, defaultValue: '' },
  routeCode: { type: DataTypes.STRING, defaultValue: '' },
  routeNumber: { type: DataTypes.STRING, defaultValue: '' },
  fromDate: { type: DataTypes.STRING, defaultValue: '' },
  toDate: { type: DataTypes.STRING, defaultValue: '' },
  status: { type: DataTypes.STRING, defaultValue: 'Active' },
});

module.exports = VehicleAssignment;
