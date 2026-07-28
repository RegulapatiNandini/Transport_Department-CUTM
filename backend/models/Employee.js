// Employee (transport rider) master for the QR attendance module.
const { DataTypes } = require('sequelize');
const { sequelize } = require('../config/db');
const { defineModel } = require('../utils/baseModel');

const Employee = defineModel(sequelize, 'Employee', {
  employeeId: { type: DataTypes.STRING, allowNull: false, unique: true },
  name: { type: DataTypes.STRING, allowNull: false },
  department: { type: DataTypes.STRING, defaultValue: '' },
  designation: { type: DataTypes.STRING, defaultValue: '' },
  shift: { type: DataTypes.STRING, defaultValue: '' },
  email: { type: DataTypes.STRING, defaultValue: '' },
  mobile: { type: DataTypes.STRING, defaultValue: '' },
  photoUrl: { type: DataTypes.STRING, defaultValue: '' },
  homeStop: { type: DataTypes.STRING, defaultValue: '' },
  status: { type: DataTypes.STRING, defaultValue: 'active' },
});

module.exports = Employee;
