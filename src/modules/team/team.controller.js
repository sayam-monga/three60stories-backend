const User = require('../../models/User');
const bcrypt = require('bcryptjs');
const { z } = require('zod');

const inviteSchema = z.object({
  email: z.string().email(),
  name: z.string().min(2),
  password: z.string().min(6)
});

const inviteMember = async (req, res) => {
  try {
    const { email, name, password } = inviteSchema.parse(req.body);

    const userExists = await User.findOne({ email });
    if (userExists) {
      return res.status(400).json({ message: 'User already exists' });
    }

    const salt = await bcrypt.genSalt(10);
    const hashedPassword = await bcrypt.hash(password, salt);

    // The agencyId comes from the ADMIN_BROKER currently making the request
    const agencyId = req.user.role === 'ADMIN_BROKER' ? req.user._id : req.user.agencyId;

    const newUser = await User.create({
      name,
      email,
      password: hashedPassword,
      role: 'TEAM_MEMBER',
      agencyId
    });

    res.status(201).json({
      message: 'Team member created',
      user: {
        id: newUser._id,
        name: newUser.name,
        email: newUser.email,
        role: newUser.role,
        agencyId: newUser.agencyId
      }
    });

  } catch (error) {
    if (error instanceof z.ZodError) {
      return res.status(400).json({ message: 'Validation error', errors: error.errors });
    }
    res.status(500).json({ message: 'Server error', error: error.message });
  }
};

const getMembers = async (req, res) => {
  try {
    const agencyId = req.user.role === 'ADMIN_BROKER' ? req.user._id : req.user.agencyId;
    
    const members = await User.find({ agencyId }).select('-password');
    res.json(members);

  } catch (error) {
    res.status(500).json({ message: 'Server error', error: error.message });
  }
};

module.exports = { inviteMember, getMembers };
