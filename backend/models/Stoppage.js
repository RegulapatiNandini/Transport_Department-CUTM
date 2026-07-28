// Individual stoppages/boarding points belonging to a route.
const { DataTypes } = require('sequelize');
const { sequelize } = require('../config/db');
const { defineModel } = require('../utils/baseModel');

const Stoppage = defineModel(sequelize, 'Stoppage', {
  routeCode: { type: DataTypes.STRING, defaultValue: '' },
  routeNumber: { type: DataTypes.STRING, defaultValue: '' },
  stopNumber: { type: DataTypes.INTEGER, defaultValue: 0 },
  stopName: { type: DataTypes.STRING, allowNull: false },
  latitude: { type: DataTypes.DOUBLE, defaultValue: 0 },
  longitude: { type: DataTypes.DOUBLE, defaultValue: 0 },
  arrivalTime: { type: DataTypes.STRING, defaultValue: '' },
  departureTime: { type: DataTypes.STRING, defaultValue: '' },
  studentsBoarding: { type: DataTypes.INTEGER, defaultValue: 0 },
  studentsDropping: { type: DataTypes.INTEGER, defaultValue: 0 },
  remarks: { type: DataTypes.TEXT, defaultValue: '' },
});

module.exports = Stoppage;
