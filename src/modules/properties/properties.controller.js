const Property = require('../../models/Property');
const Room = require('../../models/Room');
const MagicLink = require('../../models/MagicLink');
const crypto = require('crypto');
const { z } = require('zod');
const { Storage } = require('@google-cloud/storage');
const sharp = require('sharp');
const fs = require('fs');
const os = require('os');
const path = require('path');

const createPropertySchema = z.object({
  title: z.string().min(1),
  address: z.string().min(1),
  status: z.enum(['DRAFT', 'PUBLISHED']).optional(),
  agencyId: z.string().optional()
});

const createProperty = async (req, res) => {
  try {
    const { title, address, status, agencyId } = createPropertySchema.parse(req.body);

    // SUPER_ADMIN creates the property and maps it to a specific Broker Agency
    const assignedAgencyId = agencyId || req.user._id;

    const property = await Property.create({
      agencyId: assignedAgencyId,
      title,
      address,
      status: status || 'DRAFT'
    });

    res.status(201).json(property);
  } catch (error) {
    if (error instanceof z.ZodError) {
      return res.status(400).json({ message: 'Validation error', errors: error.errors });
    }
    res.status(500).json({ message: 'Server error', error: error.message });
  }
};

const getProperties = async (req, res) => {
  try {
    let query = {};
    if (req.user.role !== 'SUPER_ADMIN') {
      const agencyId = req.user.role === 'BROKER_ADMIN' ? req.user._id : req.user.agencyId;
      query.agencyId = agencyId;
    }

    // Fetch properties including the base metrics saved on the schema
    const properties = await Property.find(query).lean();
    
    // Basic stats are intrinsically present inside the 'metrics' element schema
    res.json(properties);
  } catch (error) {
    res.status(500).json({ message: 'Server error', error: error.message });
  }
};

const addRoomSchema = z.object({
  name: z.string().min(1),
  raw360ImageUrl: z.string().url().optional()
});

const addRoom = async (req, res) => {
  try {
    let query = { _id: req.params.id };
    if (req.user.role !== 'SUPER_ADMIN') {
        const agencyId = req.user.role === 'BROKER_ADMIN' ? req.user._id : req.user.agencyId;
        query.agencyId = agencyId;
    }
    
    const property = await Property.findOne(query);
    
    if (!property) {
      return res.status(404).json({ message: 'Property not found or unauthorized' });
    }

    const { name, raw360ImageUrl } = addRoomSchema.parse(req.body);

    const room = await Room.create({
      propertyId: property._id,
      name,
      raw360ImageUrl,
      hotspots: [] // Default empty spots
    });

    res.status(201).json(room);
  } catch (error) {
    if (error instanceof z.ZodError) {
      return res.status(400).json({ message: 'Validation error', errors: error.errors });
    }
    res.status(500).json({ message: 'Server error', error: error.message });
  }
};

const generateLinkSchema = z.object({
  linkType: z.enum(['ONE_TIME', 'TIME_BOUND']),
  validityHours: z.number().positive().optional()
});

const generateMagicLink = async (req, res) => {
  try {
    let query = { _id: req.params.id };
    if (req.user.role !== 'SUPER_ADMIN') {
        const agencyId = req.user.role === 'BROKER_ADMIN' ? req.user._id : req.user.agencyId;
        query.agencyId = agencyId;
    }

    const property = await Property.findOne(query);
    
    if (!property) {
      return res.status(404).json({ message: 'Property not found or unauthorized' });
    }

    const { linkType, validityHours } = generateLinkSchema.parse(req.body);

    const token = crypto.randomBytes(32).toString('hex');
    
    let expiresAt = null;
    if (linkType === 'TIME_BOUND') {
      if (!validityHours) {
        return res.status(400).json({ message: 'validityHours is required for TIME_BOUND links' });
      }
      expiresAt = new Date(Date.now() + validityHours * 60 * 60 * 1000);
    }

    const magicLink = await MagicLink.create({
      propertyId: property._id,
      token,
      linkType,
      expiresAt,
      createdBy: req.user._id
    });

    // Provide a standardized link using a process level variable or a static web url
    const baseUrl = process.env.FRONTEND_URL || 'https://domain.com';
    const linkUrl = `${baseUrl}/view/${token}`;

    res.status(201).json({
      message: 'Magic link generated successfully',
      url: linkUrl,
      magicLink
    });
  } catch (error) {
    if (error instanceof z.ZodError) {
      return res.status(400).json({ message: 'Validation error', errors: error.errors });
    }
    res.status(500).json({ message: 'Server error', error: error.message });
  }
};

const uploadRoomImage = async (req, res) => {
  try {
    const { id, roomId } = req.params;
    
    let query = { _id: id };
    if (req.user.role !== 'SUPER_ADMIN') {
        const agencyId = req.user.role === 'BROKER_ADMIN' ? req.user._id : req.user.agencyId;
        query.agencyId = agencyId;
    }
    
    // Verify Ownership
    const property = await Property.findOne(query);
    if (!property) return res.status(404).json({ message: 'Property not found' });

    const room = await Room.findOne({ _id: roomId, propertyId: property._id });
    if (!room) return res.status(404).json({ message: 'Room not found' });

    if (!req.file) return res.status(400).json({ message: 'No image file uploaded' });

    // Step 1: Use Sharp to generate the Pyramid Tiles
    const tmpDir = path.join(os.tmpdir(), `room_${roomId}_${Date.now()}`);
    const outputPrefix = path.join(tmpDir, 'output');
    
    // Creates 'output.dzi' and 'output_files/...' directory in tmp folder
    await sharp(req.file.buffer)
      .jpeg({ quality: 85 })
      .tile({
        size: 512,
        layout: 'dz' // Deep zoom pyramid layout
      })
      .toFile(outputPrefix);

    // Step 2: Upload tiles to Google Cloud Storage
    const storage = new Storage();
    const bucket = storage.bucket(process.env.GCS_BUCKET_NAME);

    // Helper recursive function to walk the deep zoom folders
    const uploadRecursive = async (dir, prefix = '') => {
      const files = await fs.promises.readdir(dir);
      
      const uploadPromises = files.map(async (file) => {
        const fullPath = path.join(dir, file);
        const stat = await fs.promises.stat(fullPath);
        
        if (stat.isDirectory()) {
          await uploadRecursive(fullPath, `${prefix}${file}/`);
        } else {
          const destination = `panos/${roomId}/${prefix}${file}`;
          // Upload ignoring the specific "output.dzi" base since we rely on the folders
          await bucket.upload(fullPath, {
            destination,
            // Skip public ACL since Bucket is Uniformly Public
          });
        }
      });
      
      await Promise.all(uploadPromises);
    };

    await uploadRecursive(tmpDir);

    // Cleanup local tmp memory
    await fs.promises.rm(tmpDir, { recursive: true, force: true });

    // Step 2.5: Upload the RAW monolithic buffer natively alongside chunks for AI Staging!
    const rawFileName = `panos/${roomId}/raw_${roomId}_${Date.now()}.jpg`;
    const rawFile = bucket.file(rawFileName);
    await rawFile.save(req.file.buffer, {
        contentType: req.file.mimetype || 'image/jpeg',
    });

    // Step 3: Update Database
    const baseUrl = `https://storage.googleapis.com/${process.env.GCS_BUCKET_NAME}/panos/${roomId}/output_files/`;
    const monolithicUrl = `https://storage.googleapis.com/${process.env.GCS_BUCKET_NAME}/${rawFileName}`;
    
    room.raw360ImageUrl = baseUrl;
    room.monolithicUrl = monolithicUrl;
    await room.save();

    res.json({ message: 'Tiles generated and uploaded successfully!', baseUrl, room });
  } catch (error) {
    console.error('Tile upload error:', error);
    res.status(500).json({ message: 'Processing failed', error: error.message });
  }
};

module.exports = {
  createProperty,
  getProperties,
  addRoom,
  generateMagicLink,
  uploadRoomImage
};
