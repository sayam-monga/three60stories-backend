const mongoose = require('mongoose');

const magicLinkSchema = new mongoose.Schema({
  propertyId: { type: mongoose.Schema.Types.ObjectId, ref: 'Property', required: true },
  token: { type: String, required: true, unique: true },
  linkType: { type: String, enum: ['ONE_TIME', 'TIME_BOUND'], required: true },
  expiresAt: { type: Date },
  isUsed: { type: Boolean, default: false },
  createdBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true }
}, { timestamps: true });

module.exports = mongoose.model('MagicLink', magicLinkSchema);
