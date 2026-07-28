// User accounts (local + Google). Passwords are bcrypt-hashed via hooks.
const { DataTypes } = require('sequelize');
const bcrypt = require('bcryptjs');
const { sequelize } = require('../config/db');
const { defineModel } = require('../utils/baseModel');
const { ALL_ROLES, ROLES } = require('../utils/roles');

const SALT_ROUNDS = Number(process.env.BCRYPT_SALT_ROUNDS || 10);

async function hashPassword(plainPassword, saltRounds = SALT_ROUNDS) {
  if (!plainPassword) return plainPassword;
  return bcrypt.hash(plainPassword, saltRounds);
}

const User = defineModel(sequelize, 'User', {
  name: { type: DataTypes.STRING, allowNull: false },
  username: { type: DataTypes.STRING, unique: true },
  email: { type: DataTypes.STRING, unique: true },
  password: { type: DataTypes.STRING },
  role: { type: DataTypes.STRING, defaultValue: ROLES.STUDENT },
  provider: { type: DataTypes.STRING, defaultValue: 'local' },
  picture: { type: DataTypes.STRING, defaultValue: '' },
  phone: { type: DataTypes.STRING, defaultValue: '' },
  active: { type: DataTypes.BOOLEAN, defaultValue: true },
  lastLogin: { type: DataTypes.DATE },
});

User.beforeSave(async (user) => {
  if (user.changed('password') && user.password) {
    if (!/^\$2[aby]\$/.test(user.password)) {
      user.password = await hashPassword(user.password, SALT_ROUNDS);
    }
  }
});

User.prototype.comparePassword = function comparePassword(plain) {
  if (!this.password) return Promise.resolve(false);
  return bcrypt.compare(plain, this.password);
};

module.exports = User;
module.exports.hashPassword = hashPassword;
