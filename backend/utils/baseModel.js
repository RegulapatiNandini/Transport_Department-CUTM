// Sequelize model builder helper applied to every domain model.
// Adds:
//   - primary key auto-increment `id`
//   - a human-readable unique `code` business key (e.g. VEH-001, RTE-01)
//   - automatic createdAt/updatedAt timestamps
//   - clean JSON transformation exposing `id` as `code` (or numeric PK), stripping `password`
const { DataTypes } = require('sequelize');

function defineModel(sequelize, modelName, attributes = {}, options = {}) {
  const mergedAttributes = {
    id: {
      type: DataTypes.INTEGER,
      autoIncrement: true,
      primaryKey: true,
    },
    code: {
      type: DataTypes.STRING,
      allowNull: true,
      unique: true,
    },
    ...attributes,
  };

  const modelOptions = {
    timestamps: true,
    ...options,
  };

  const Model = sequelize.define(modelName, mergedAttributes, modelOptions);

  // Custom instance method to clean JSON output to match Mongoose shape
  Model.prototype.toJSON = function () {
    const values = { ...this.get() };
    values.id = values.code || values.id;
    delete values.password;
    return values;
  };

  return Model;
}

module.exports = { defineModel };
