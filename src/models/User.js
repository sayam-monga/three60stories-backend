const mongoose = require('mongoose');

const userSchema = new mongoose.Schema({
  email: { type: String, required: true, unique: true },
  password: { type: String, required: true },
  name: { type: String, required: true },
  role: { 
    type: String, 
    enum: ['SUPER_ADMIN', 'BROKER_ADMIN', 'BROKER_AGENT'], 
    required: true 
  },
  // Referencing another User (i.e. to mark who their Admin/Broker is)
  agencyId: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
  // Track active sessions for security revocation
  refreshTokens: [{ type: String }]
}, { timestamps: true });

module.exports = mongoose.model('User', userSchema);
