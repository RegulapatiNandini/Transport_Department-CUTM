// Faculty/staff who use transport.
const { DataTypes } = require('sequelize');
const { sequelize } = require('../config/db');
const { defineModel } = require('../utils/baseModel');

const Faculty = defineModel(sequelize, 'Faculty', {
  name: { type: DataTypes.STRING, allowNull: false },
  employeeId: { type: DataTypes.STRING, defaultValue: '' },
  department: { type: DataTypes.STRING, defaultValue: '' },
  designation: { type: DataTypes.STRING, defaultValue: '' },
  mobile: { type: DataTypes.STRING, defaultValue: '' },
  email: { type: DataTypes.STRING, defaultValue: '' },
  routeCode: { type: DataTypes.STRING, defaultValue: '' },
  route: { type: DataTypes.STRING, defaultValue: '' },
  stopName: { type: DataTypes.STRING, defaultValue: '' },
  status: { type: DataTypes.STRING, defaultValue: 'Active' },
});

module.exports = Faculty;
