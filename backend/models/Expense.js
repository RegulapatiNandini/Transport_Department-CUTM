// General transport expenses (fuel handled separately, but can be summarised here).
const { DataTypes } = require('sequelize');
const { sequelize } = require('../config/db');
const { defineModel } = require('../utils/baseModel');

const Expense = defineModel(sequelize, 'Expense', {
  expenseDate: { type: DataTypes.STRING, defaultValue: '' },
  category: { type: DataTypes.STRING, defaultValue: 'General' },
  vehicleCode: { type: DataTypes.STRING, defaultValue: '' },
  vehicleNumber: { type: DataTypes.STRING, defaultValue: '' },
  description: { type: DataTypes.TEXT, defaultValue: '' },
  amount: { type: DataTypes.DOUBLE, defaultValue: 0 },
  paidTo: { type: DataTypes.STRING, defaultValue: '' },
  mode: { type: DataTypes.STRING, defaultValue: 'Cash' },
  remarks: { type: DataTypes.TEXT, defaultValue: '' },
});

module.exports = Expense;
