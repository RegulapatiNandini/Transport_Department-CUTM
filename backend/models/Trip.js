// Daily trips run on routes (today's trips + trip history).
const { DataTypes } = require('sequelize');
const { sequelize } = require('../config/db');
const { defineModel } = require('../utils/baseModel');

const Trip = defineModel(sequelize, 'Trip', {
  tripDate: { type: DataTypes.STRING, defaultValue: '' },
  routeCode: { type: DataTypes.STRING, defaultValue: '' },
  routeNumber: { type: DataTypes.STRING, defaultValue: '' },
  vehicleCode: { type: DataTypes.STRING, defaultValue: '' },
  vehicleNumber: { type: DataTypes.STRING, defaultValue: '' },
  driverCode: { type: DataTypes.STRING, defaultValue: '' },
  driver: { type: DataTypes.STRING, defaultValue: '' },
  shift: { type: DataTypes.STRING, defaultValue: 'Morning' },
  startTime: { type: DataTypes.STRING, defaultValue: '' },
  endTime: { type: DataTypes.STRING, defaultValue: '' },
  studentsCount: { type: DataTypes.INTEGER, defaultValue: 0 },
  status: { type: DataTypes.STRING, defaultValue: 'Scheduled' },
  remarks: { type: DataTypes.TEXT, defaultValue: '' },
});

module.exports = Trip;
