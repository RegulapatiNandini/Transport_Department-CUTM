// Transport fee ledger per student/route.
const { DataTypes } = require('sequelize');
const { sequelize } = require('../config/db');
const { defineModel } = require('../utils/baseModel');

const TransportFee = defineModel(sequelize, 'TransportFee', {
  studentCode: { type: DataTypes.STRING, defaultValue: '' },
  studentName: { type: DataTypes.STRING, defaultValue: '' },
  routeCode: { type: DataTypes.STRING, defaultValue: '' },
  route: { type: DataTypes.STRING, defaultValue: '' },
  academicYear: { type: DataTypes.STRING, defaultValue: '2026-27' },
  amount: { type: DataTypes.DOUBLE, defaultValue: 0 },
  paidAmount: { type: DataTypes.DOUBLE, defaultValue: 0 },
  dueAmount: { type: DataTypes.DOUBLE, defaultValue: 0 },
  status: { type: DataTypes.STRING, defaultValue: 'Pending' },
  paymentDate: { type: DataTypes.STRING, defaultValue: '' },
  receiptNumber: { type: DataTypes.STRING, defaultValue: '' },
});

module.exports = TransportFee;
