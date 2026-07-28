// Role reference data (persona + permission summary).
const { DataTypes } = require('sequelize');
const { sequelize } = require('../config/db');
const { defineModel } = require('../utils/baseModel');

const Role = defineModel(sequelize, 'Role', {
  name: { type: DataTypes.STRING, allowNull: false, unique: true },
  description: { type: DataTypes.STRING, defaultValue: '' },
  permissions: { type: DataTypes.JSON, defaultValue: [] },
  builtIn: { type: DataTypes.BOOLEAN, defaultValue: true },
});

module.exports = Role;
