const mongoose = require('mongoose');

const propertySchema = new mongoose.Schema({
  agencyId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  title: { type: String, required: true },
  address: { type: String, required: true },
  status: { type: String, enum: ['DRAFT', 'PUBLISHED'], default: 'DRAFT' },
  metrics: {
    totalViews: { type: Number, default: 0 },
    uniqueViewers: { type: Number, default: 0 }
  }
}, { timestamps: true });

module.exports = mongoose.model('Property', propertySchema);
