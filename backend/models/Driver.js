// Drivers & transport staff (merged from HR + licensing sheets).
const { DataTypes } = require('sequelize');
const { sequelize } = require('../config/db');
const { defineModel } = require('../utils/baseModel');

const Driver = defineModel(sequelize, 'Driver', {
  employeeId: { type: DataTypes.STRING, defaultValue: '' },
  name: { type: DataTypes.STRING, allowNull: false },
  designation: { type: DataTypes.STRING, defaultValue: 'Driver' },
  department: { type: DataTypes.STRING, defaultValue: 'Transport' },
  photo: { type: DataTypes.STRING, defaultValue: '' },
  mobile: { type: DataTypes.STRING, defaultValue: '' },
  email: { type: DataTypes.STRING, defaultValue: '' },
  address: { type: DataTypes.TEXT, defaultValue: '' },
  aadhar: { type: DataTypes.STRING, defaultValue: '' },
  licenseNumber: { type: DataTypes.STRING, defaultValue: '' },
  licenseExpiry: { type: DataTypes.STRING, defaultValue: '' },
  dob: { type: DataTypes.STRING, defaultValue: '' },
  dateOfJoining: { type: DataTypes.STRING, defaultValue: '' },
  experience: { type: DataTypes.DOUBLE, defaultValue: 0 },
  emergencyContact: { type: DataTypes.STRING, defaultValue: '' },
  assignedVehicleCode: { type: DataTypes.STRING, defaultValue: '' },
  assignedVehicle: { type: DataTypes.STRING, defaultValue: '' },
  assignedRouteCode: { type: DataTypes.STRING, defaultValue: '' },
  assignedRoute: { type: DataTypes.STRING, defaultValue: '' },
  status: { type: DataTypes.STRING, defaultValue: 'Available' },
});

module.exports = Driver;
