const express = require('express');
const router = express.Router();
const store = require('../store');
const { runOrchestrator } = require('../geminiOrchestrator');

function isTextContent(content) {
  if (typeof content !== 'string') return false;
  if (content.length === 0) return false;
  if (content.length > 1000000) return false;
  const imagePatterns = [
    /data:image/i,
    /https?:\/\/.*\.(jpg|jpeg|png|gif|webp|bmp)/i,
    /\x00/,
  ];
  for (const pattern of imagePatterns) {
    if (pattern.test(content)) return false;
  }
  return true;
}

router.post('/', async (req, res) => {
  try {
    const { source, content, sender } = req.body;
    
    if (!source || !content) {
      return res.status(400).json({ error: 'source and content are required' });
    }
    
    if (!isTextContent(content)) {
      return res.status(400).json({ error: 'Content must be text only. Images are not supported.' });
    }
    
    const senderName = sender || 'Unknown';
    
    const incident = await store.createIncident(source, content, senderName);
    
    const io = req.app.get('io');
    if (io) {
      io.emit('live_event', {
        message: `New incident created: ${incident.id}`,
        type: 'incident',
        timestamp: new Date().toISOString()
      });
    }
    
    res.json({
      incidentId: incident.id,
      message: 'Incident created, orchestration started'
    });
    
    if (io) {
      setTimeout(() => {
        runOrchestrator(incident.id, content, io);
      }, 500);
    }
  } catch (error) {
    console.error('[API] Ingest error:', error.message);
    res.status(500).json({ error: error.message });
  }
});

module.exports = router;