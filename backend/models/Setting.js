// Key/value application settings.
const { DataTypes } = require('sequelize');
const { sequelize } = require('../config/db');
const { defineModel } = require('../utils/baseModel');

const Setting = defineModel(sequelize, 'Setting', {
  key: { type: DataTypes.STRING, allowNull: false, unique: true },
  value: { type: DataTypes.JSON, defaultValue: '' },
  group: { type: DataTypes.STRING, defaultValue: 'general' },
  label: { type: DataTypes.STRING, defaultValue: '' },
  description: { type: DataTypes.TEXT, defaultValue: '' },
});

module.exports = Setting;
