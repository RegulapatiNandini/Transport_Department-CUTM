// Fuel / refuelling logs per vehicle.
const { DataTypes } = require('sequelize');
const { sequelize } = require('../config/db');
const { defineModel } = require('../utils/baseModel');

const Fuel = defineModel(sequelize, 'Fuel', {
  vehicleCode: { type: DataTypes.STRING, defaultValue: '' },
  vehicleNumber: { type: DataTypes.STRING, defaultValue: '' },
  fuelDate: { type: DataTypes.STRING, defaultValue: '' },
  quantity: { type: DataTypes.DOUBLE, defaultValue: 0 },
  mileage: { type: DataTypes.DOUBLE, defaultValue: 0 },
  price: { type: DataTypes.DOUBLE, defaultValue: 0 },
  amount: { type: DataTypes.DOUBLE, defaultValue: 0 },
  fuelStation: { type: DataTypes.STRING, defaultValue: '' },
  odometer: { type: DataTypes.DOUBLE, defaultValue: 0 },
});

module.exports = Fuel;
