// Latest known GPS position per active vehicle/route for the live map.
const { DataTypes } = require('sequelize');
const { sequelize } = require('../config/db');
const { defineModel } = require('../utils/baseModel');

const VehiclePosition = defineModel(sequelize, 'VehiclePosition', {
  routeCode: { type: DataTypes.STRING, defaultValue: '' },
  routeNumber: { type: DataTypes.STRING, defaultValue: '' },
  vehicleCode: { type: DataTypes.STRING, defaultValue: '' },
  vehicleNumber: { type: DataTypes.STRING, defaultValue: '' },
  deviceCode: { type: DataTypes.STRING, defaultValue: '' },
  lat: { type: DataTypes.DOUBLE, defaultValue: 0 },
  lng: { type: DataTypes.DOUBLE, defaultValue: 0 },
  speed: { type: DataTypes.DOUBLE, defaultValue: 0 },
  heading: { type: DataTypes.DOUBLE, defaultValue: 0 },
  recordedAt: { type: DataTypes.DATE, defaultValue: DataTypes.NOW },
});

module.exports = VehiclePosition;
