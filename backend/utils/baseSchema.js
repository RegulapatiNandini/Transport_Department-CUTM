// Mongoose plugin applied to every domain model. Adds:
//   - a human-readable unique `code` business key (e.g. VEH-001, RTE-01)
//   - automatic createdAt/updatedAt timestamps
//   - a clean JSON shape: `id` (code or _id), no `_id`/`__v`/`password`
module.exports = function basePlugin(schema) {
  if (!schema.path('code')) {
    schema.add({ code: { type: String, trim: true, index: true } });
  }
  schema.set('timestamps', true);

  const transform = (doc, ret) => {
    ret.id = ret.code || String(ret._id);
    delete ret._id;
    delete ret.__v;
    delete ret.password;
    return ret;
  };
  schema.set('toJSON', { virtuals: true, transform });
  schema.set('toObject', { virtuals: true, transform });
};
