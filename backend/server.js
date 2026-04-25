require('dotenv').config();
const express = require('express');
const http = require('http');
const { Server } = require('socket.io');
const cors = require('cors');
const path = require('path');
const fs = require('fs');

const incidentsRouter = require('./routes/incidents');
const ingestRouter = require('./routes/ingest');
const uploadRouter = require('./routes/upload');
const store = require('./store');

const app = express();
const server = http.createServer(app);

const io = new Server(server, {
  cors: {
    origin: '*',
    methods: ['GET', 'POST']
  }
});

app.set('io', io);

app.use(cors());
app.use(express.json());
app.use(express.static('frontend'));

const uploadsDir = path.join(__dirname, 'uploads');
if (!fs.existsSync(uploadsDir)) {
  fs.mkdirSync(uploadsDir);
}

app.use('/api/incidents', incidentsRouter);
app.use('/api/ingest', ingestRouter);
app.use('/api/upload', uploadRouter);

app.get('/api/dashboard-stats', async (req, res) => {
  try {
    const stats = await store.getDashboardStats();
    res.json({
      totalIncidents: stats?.totalIncidents || 0,
      resolvedToday: stats?.resolvedToday || 0,
      criticalActive: stats?.criticalActive || 0,
      avgResolutionTime: stats?.avgResolutionTime || 0
    });
  } catch (error) {
    console.error('[API] Dashboard stats error:', error.message);
    res.json({
      totalIncidents: 0,
      resolvedToday: 0,
      criticalActive: 0,
      avgResolutionTime: 0
    });
  }
});

app.get('/api/inventory', async (req, res) => {
  try {
    const inventory = await store.getAllInventory();
    res.json({ inventory: inventory || [] });
  } catch (error) {
    console.error('[API] Inventory error:', error.message);
    res.json({ inventory: [] });
  }
});

app.get('/api/containers', async (req, res) => {
  try {
    const containers = await store.getAllContainers();
    res.json({ containers });
  } catch (error) {
    console.error('[API] Containers error:', error.message);
    res.status(500).json({ error: error.message });
  }
});

app.get('/api/documents', async (req, res) => {
  try {
    const documents = await store.getAllDocuments();
    res.json({ documents });
  } catch (error) {
    console.error('[API] Documents error:', error.message);
    res.status(500).json({ error: error.message });
  }
});

app.get('/', (req, res) => {
  res.sendFile(path.join(__dirname, 'frontend', 'index.html'));
});

io.on('connection', (socket) => {
  console.log(`[SocketIO] Client connected: ${socket.id}`);
  
  socket.on('join_incident', (incidentId) => {
    socket.join(incidentId);
    console.log(`[SocketIO] Client ${socket.id} joined incident room: ${incidentId}`);
  });
  
  socket.on('leave_incident', (incidentId) => {
    socket.leave(incidentId);
    console.log(`[SocketIO] Client ${socket.id} left incident room: ${incidentId}`);
  });
  
  socket.on('disconnect', () => {
    console.log(`[SocketIO] Client disconnected: ${socket.id}`);
  });
});

const PORT = process.env.PORT || 3000;

async function startServer() {
  try {
    await store.initializeSeedData();
    
    server.listen(PORT, () => {
      console.log(`
╔═══════════════════════════════════════════════════════════╗
║           CHAINGUARDIAN SERVER RUNNING                   ║
║                                                           ║
║   🌐 http://localhost:${PORT}                             ║
║   🔌 Socket.IO enabled                                  ║
║   🤖 GLM Orchestrator ready                             ║
║   🗄️  Supabase connected                                ║
╚═══════════════════════════════════════════════════════════╝
      `);
    });
  } catch (error) {
    console.error('[ChainGuardian] Failed to start:', error.message);
    process.exit(1);
  }
}

startServer();