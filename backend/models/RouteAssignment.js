// Maps an employee to a route (inbound/outbound), with board & alight stops.
const { DataTypes } = require('sequelize');
const { sequelize } = require('../config/db');
const { defineModel } = require('../utils/baseModel');

const RouteAssignment = defineModel(sequelize, 'RouteAssignment', {
  employeeId: { type: DataTypes.STRING, allowNull: false },
  employeeName: { type: DataTypes.STRING, defaultValue: '' },
  routeCode: { type: DataTypes.STRING, allowNull: false },
  routeNumber: { type: DataTypes.STRING, defaultValue: '' },
  direction: { type: DataTypes.STRING, defaultValue: 'inbound' },
  boardStopCode: { type: DataTypes.STRING, defaultValue: '' },
  boardStopName: { type: DataTypes.STRING, defaultValue: '' },
  alightStopCode: { type: DataTypes.STRING, defaultValue: '' },
  alightStopName: { type: DataTypes.STRING, defaultValue: '' },
  effectiveFrom: { type: DataTypes.STRING, defaultValue: '' },
  effectiveTo: { type: DataTypes.STRING, defaultValue: '' },
  isActive: { type: DataTypes.BOOLEAN, defaultValue: true },
});

module.exports = RouteAssignment;
