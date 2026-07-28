// Student boarding attendance per trip.
const { DataTypes } = require('sequelize');
const { sequelize } = require('../config/db');
const { defineModel } = require('../utils/baseModel');

const Attendance = defineModel(sequelize, 'Attendance', {
  date: { type: DataTypes.STRING, defaultValue: '' },
  tripCode: { type: DataTypes.STRING, defaultValue: '' },
  routeCode: { type: DataTypes.STRING, defaultValue: '' },
  routeNumber: { type: DataTypes.STRING, defaultValue: '' },
  studentCode: { type: DataTypes.STRING, defaultValue: '' },
  studentName: { type: DataTypes.STRING, defaultValue: '' },
  status: { type: DataTypes.STRING, defaultValue: 'Present' },
  boardedAt: { type: DataTypes.STRING, defaultValue: '' },
});

module.exports = Attendance;
