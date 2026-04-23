const mongoose = require('mongoose');

const roomSchema = new mongoose.Schema({
  propertyId: { type: mongoose.Schema.Types.ObjectId, ref: 'Property', required: true },
  name: { type: String, required: true },
  raw360ImageUrl: { type: String, default: 'pending' },
  monolithicUrl: { type: String },
  aiStyles: {
    type: Map,
    of: String
  },
  hotspots: [{
    targetRoomId: { type: mongoose.Schema.Types.ObjectId, ref: 'Room' },
    x: { type: Number, required: true },
    y: { type: Number, required: true },
    z: { type: Number, required: true },
    label: { type: String }
  }]
}, { timestamps: true });

module.exports = mongoose.model('Room', roomSchema);
