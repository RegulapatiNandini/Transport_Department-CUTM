// Students who use transport.
const { DataTypes } = require('sequelize');
const { sequelize } = require('../config/db');
const { defineModel } = require('../utils/baseModel');

const Student = defineModel(sequelize, 'Student', {
  name: { type: DataTypes.STRING, allowNull: false },
  rollNumber: { type: DataTypes.STRING, defaultValue: '' },
  course: { type: DataTypes.STRING, defaultValue: '' },
  department: { type: DataTypes.STRING, defaultValue: '' },
  year: { type: DataTypes.STRING, defaultValue: '' },
  gender: { type: DataTypes.STRING, defaultValue: '' },
  mobile: { type: DataTypes.STRING, defaultValue: '' },
  email: { type: DataTypes.STRING, defaultValue: '' },
  address: { type: DataTypes.TEXT, defaultValue: '' },
  routeCode: { type: DataTypes.STRING, defaultValue: '' },
  route: { type: DataTypes.STRING, defaultValue: '' },
  stopName: { type: DataTypes.STRING, defaultValue: '' },
  boardingPoint: { type: DataTypes.STRING, defaultValue: '' },
  feeStatus: { type: DataTypes.STRING, defaultValue: 'Pending' },
  status: { type: DataTypes.STRING, defaultValue: 'Active' },
});

module.exports = Student;
