// System notifications / alerts surfaced in the UI and via Socket.io.
const { DataTypes } = require('sequelize');
const { sequelize } = require('../config/db');
const { defineModel } = require('../utils/baseModel');

const Notification = defineModel(sequelize, 'Notification', {
  title: { type: DataTypes.STRING, allowNull: false },
  message: { type: DataTypes.TEXT, defaultValue: '' },
  type: { type: DataTypes.STRING, defaultValue: 'system' },
  severity: { type: DataTypes.STRING, defaultValue: 'info' },
  read: { type: DataTypes.BOOLEAN, defaultValue: false },
  date: { type: DataTypes.DATE, defaultValue: DataTypes.NOW },
  entity: { type: DataTypes.STRING, defaultValue: '' },
  link: { type: DataTypes.STRING, defaultValue: '' },
});

module.exports = Notification;
