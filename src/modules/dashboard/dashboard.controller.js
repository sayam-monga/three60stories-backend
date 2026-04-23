const Property = require('../../models/Property');
const User = require('../../models/User');
const Room = require('../../models/Room');
const MagicLink = require('../../models/MagicLink');

const getDashboardStats = async (req, res) => {
  try {
    const agencyId = req.user.role === 'ADMIN_BROKER' ? req.user._id : req.user.agencyId;

    // 1. Total Properties
    const totalProperties = await Property.countDocuments({ agencyId });

    // 2. Total Team Members
    const totalTeamMembers = await User.countDocuments({ agencyId, role: 'TEAM_MEMBER' });

    // 3. Aggregate Total Views across all properties
    const properties = await Property.find({ agencyId }).select('metrics');
    const totalViews = properties.reduce((acc, curr) => acc + (curr.metrics?.totalViews || 0), 0);

    // 4. Count Active Magic Links (not expired and not used)
    const activeLinks = await MagicLink.countDocuments({ 
      propertyId: { $in: properties.map(p => p._id) },
      isUsed: false,
      $or: [
        { expiresAt: null },
        { expiresAt: { $gt: new Date() } }
      ]
    });

    res.json({
      totalProperties,
      totalTeamMembers,
      totalViews,
      activeLinks
    });
  } catch (error) {
    res.status(500).json({ message: 'Server error', error: error.message });
  }
};

const getDashboardProperties = async (req, res) => {
  try {
    const agencyId = req.user.role === 'ADMIN_BROKER' ? req.user._id : req.user.agencyId;

    // Fetch base properties
    const properties = await Property.find({ agencyId }).sort({ createdAt: -1 }).lean();

    const propertyIds = properties.map(p => p._id);

    // Aggregate room counts per property
    const rooms = await Room.aggregate([
      { $match: { propertyId: { $in: propertyIds } } },
      { $group: { _id: "$propertyId", count: { $sum: 1 } } }
    ]);

    // Aggregate generated link counts per property
    const links = await MagicLink.aggregate([
      { $match: { propertyId: { $in: propertyIds } } },
      { $group: { _id: "$propertyId", count: { $sum: 1 } } }
    ]);

    // Merge everything into a rich array for the frontend table/list
    const enhancedProperties = properties.map(property => {
      const roomCount = rooms.find(r => r._id.toString() === property._id.toString())?.count || 0;
      const linkCount = links.find(l => l._id.toString() === property._id.toString())?.count || 0;
      
      return {
        ...property,
        stats: {
          rooms: roomCount,
          generatedLinks: linkCount,
          views: property.metrics?.totalViews || 0
        }
      };
    });

    res.json(enhancedProperties);
  } catch (error) {
    res.status(500).json({ message: 'Server error', error: error.message });
  }
};

module.exports = {
  getDashboardStats,
  getDashboardProperties
};
