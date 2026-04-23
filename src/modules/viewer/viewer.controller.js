const MagicLink = require('../../models/MagicLink');
const Property = require('../../models/Property');
const Room = require('../../models/Room');

const getTourData = async (req, res) => {
  try {
    const { token } = req.params;

    // Step A: Validation
    const magicLink = await MagicLink.findOne({ token });
    
    if (!magicLink) {
      return res.status(404).json({ message: 'Link not found' });
    }

    if (magicLink.expiresAt && magicLink.expiresAt.getTime() < Date.now()) {
      return res.status(403).json({ message: 'Link Expired' });
    }

    if (magicLink.linkType === 'ONE_TIME' && magicLink.isUsed) {
      return res.status(403).json({ message: 'Link already used' });
    }

    // Step B: Update Link Status and Increment Property Views
    if (magicLink.linkType === 'ONE_TIME') {
      magicLink.isUsed = true;
      await magicLink.save();
    }

    const property = await Property.findByIdAndUpdate(
      magicLink.propertyId,
      { $inc: { 'metrics.totalViews': 1 } },
      { new: true }
    ).lean();

    if (!property) {
      return res.status(404).json({ message: 'Associated property not found' });
    }

    // Step C: Data Aggregation & Transformation
    const rooms = await Room.find({ propertyId: property._id }).lean();
    
    // Transform array to a dictionary using _id as key for fast 3D engine lookups
    const roomsDictionary = {};
    for (const room of rooms) {
      roomsDictionary[room._id.toString()] = room;
    }

    const payload = {
      property: {
        id: property._id,
        title: property.title,
        address: property.address,
        status: property.status,
        metrics: property.metrics
      },
      rooms: roomsDictionary
    };

    res.json(payload);

  } catch (error) {
    res.status(500).json({ message: 'Server error', error: error.message });
  }
};

module.exports = {
  getTourData
};
