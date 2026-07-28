// Ordered stops on a route with GPS coordinates and geofence radius.
const { DataTypes } = require('sequelize');
const { sequelize } = require('../config/db');
const { defineModel } = require('../utils/baseModel');

const RouteStop = defineModel(sequelize, 'RouteStop', {
  routeCode: { type: DataTypes.STRING, allowNull: false },
  routeNumber: { type: DataTypes.STRING, defaultValue: '' },
  stopSequence: { type: DataTypes.INTEGER, defaultValue: 1 },
  stopName: { type: DataTypes.STRING, defaultValue: '' },
  lat: { type: DataTypes.DOUBLE, defaultValue: 0 },
  lng: { type: DataTypes.DOUBLE, defaultValue: 0 },
  expectedOffsetMin: { type: DataTypes.INTEGER, defaultValue: 0 },
  geofenceRadiusM: { type: DataTypes.DOUBLE, defaultValue: 500 },
  isActive: { type: DataTypes.BOOLEAN, defaultValue: true },
});

module.exports = RouteStop;
