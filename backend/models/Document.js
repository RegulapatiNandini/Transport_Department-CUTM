// Uploaded documents (PDF/image) tied to a vehicle or standalone.
const { DataTypes } = require('sequelize');
const { sequelize } = require('../config/db');
const { defineModel } = require('../utils/baseModel');

const Document = defineModel(sequelize, 'Document', {
  title: { type: DataTypes.STRING, allowNull: false },
  category: { type: DataTypes.STRING, defaultValue: 'General' },
  vehicleCode: { type: DataTypes.STRING, defaultValue: '' },
  vehicleNumber: { type: DataTypes.STRING, defaultValue: '' },
  entityType: { type: DataTypes.STRING, defaultValue: 'vehicle' },
  documentUrl: { type: DataTypes.STRING, defaultValue: '' },
  fileName: { type: DataTypes.STRING, defaultValue: '' },
  mimeType: { type: DataTypes.STRING, defaultValue: '' },
  size: { type: DataTypes.INTEGER, defaultValue: 0 },
  uploadedBy: { type: DataTypes.STRING, defaultValue: '' },
  notes: { type: DataTypes.TEXT, defaultValue: '' },
  expiryDate: { type: DataTypes.STRING, defaultValue: '' },
});

module.exports = Document;
