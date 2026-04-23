const path = require('path');
require('dotenv').config({ path: path.join(__dirname, '../.env') });
const express = require('express');
const cors = require('cors');
const cookieParser = require('cookie-parser');
const connectDB = require('./config/db');

// Connect Database
connectDB();

const app = express();

// Middlewares
app.use(cors({ 
  origin: ['http://localhost:5173', 'http://localhost:5174', 'http://localhost:5175'], 
  credentials: true 
}));
app.use(express.json());
app.use(cookieParser());

// Routes
const authRoutes = require('./modules/auth/auth.routes');
const teamRoutes = require('./modules/team/team.routes');
const propertyRoutes = require('./modules/properties/properties.routes');
const viewerRoutes = require('./modules/viewer/viewer.routes');
const dashboardRoutes = require('./modules/dashboard/dashboard.routes');

app.use('/api/auth', authRoutes);
app.use('/api/team', teamRoutes);
app.use('/api/properties', propertyRoutes);
app.use('/api/viewer', viewerRoutes);
app.use('/api/dashboard', dashboardRoutes);

const PORT = process.env.PORT || 5000;

app.listen(PORT, () => {
  console.log(`Server started on port ${PORT}`);
});
