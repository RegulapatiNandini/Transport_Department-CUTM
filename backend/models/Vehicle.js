// Fleet vehicles: buses, cars, trucks, ambulance, etc.
const { DataTypes } = require('sequelize');
const { sequelize } = require('../config/db');
const { defineModel } = require('../utils/baseModel');

const Vehicle = defineModel(sequelize, 'Vehicle', {
  vehicleNumber: { type: DataTypes.STRING, allowNull: false },
  registrationNumber: { type: DataTypes.STRING, defaultValue: '' },
  vehicleType: { type: DataTypes.STRING, defaultValue: 'HMV' },
  category: { type: DataTypes.STRING, defaultValue: 'Bus' },
  brand: { type: DataTypes.STRING, defaultValue: '' },
  model: { type: DataTypes.STRING, defaultValue: '' },
  description: { type: DataTypes.TEXT, defaultValue: '' },
  engineNumber: { type: DataTypes.STRING, defaultValue: '' },
  chassisNumber: { type: DataTypes.STRING, defaultValue: '' },
  fuelType: { type: DataTypes.STRING, defaultValue: 'Diesel' },
  seatingCapacity: { type: DataTypes.INTEGER, defaultValue: 0 },
  purchaseDate: { type: DataTypes.STRING, defaultValue: '' },
  purchaseCost: { type: DataTypes.DOUBLE, defaultValue: 0 },
  color: { type: DataTypes.STRING, defaultValue: '' },
  status: { type: DataTypes.STRING, defaultValue: 'Active' },
  image: { type: DataTypes.STRING, defaultValue: '' },
  assignedDriverCode: { type: DataTypes.STRING, defaultValue: '' },
  assignedDriver: { type: DataTypes.STRING, defaultValue: '' },
  assignedRouteCode: { type: DataTypes.STRING, defaultValue: '' },
  assignedRoute: { type: DataTypes.STRING, defaultValue: '' },
  currentLocation: { type: DataTypes.STRING, defaultValue: '' },
  remarks: { type: DataTypes.TEXT, defaultValue: '' },
});

module.exports = Vehicle;
