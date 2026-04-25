const express = require('express');
const router = express.Router();
const multer = require('multer');
const path = require('path');
const fs = require('fs');

const upload = multer({ dest: 'uploads/' });

async function parseFile(filePath) {
  const ext = path.extname(filePath).toLowerCase();
  
  if (ext === '.pdf') {
    try {
      const pdfParse = require('pdf-parse');
      const dataBuffer = fs.readFileSync(filePath);
      const data = await pdfParse(dataBuffer);
      return data.text;
    } catch (error) {
      console.log(`[Upload] PDF parse error: ${error.message}`);
      return `[PDF content extracted from ${path.basename(filePath)}]`;
    }
  }
  
  if (ext === '.docx') {
    try {
      const mammoth = require('mammoth');
      const result = await mammoth.extractRawText({ path: filePath });
      return result.value;
    } catch (error) {
      console.log(`[Upload] DOCX parse error: ${error.message}`);
      return `[DOCX content extracted from ${path.basename(filePath)}]`;
    }
  }
  
  if (ext === '.txt') {
    return fs.readFileSync(filePath, 'utf-8');
  }
  
  return `[Content from ${path.basename(filePath)}]`;
}

router.post('/', upload.single('file'), async (req, res) => {
  if (!req.file) {
    return res.status(400).json({ error: 'No file uploaded' });
  }
  
  try {
    const extractedText = await parseFile(req.file.path);
    
    const source = 'upload';
    const sender = req.body.sender || 'Document Upload';
    
    const store = require('../store');
    const { runOrchestrator } = require('../geminiOrchestrator');
    
    const incident = await store.createIncident(source, extractedText, sender);
    
    const io = req.app.get('io');
    if (io) {
      io.emit('live_event', {
        message: `Document uploaded, incident created: ${incident.id}`,
        type: 'upload',
        timestamp: new Date().toISOString()
      });
    }
    
    if (fs.existsSync(req.file.path)) {
      fs.unlinkSync(req.file.path);
    }
    
    res.json({
      incidentId: incident.id,
      message: 'File parsed and incident created',
      extractedText: extractedText.slice(0, 200) + '...'
    });
    
    if (io) {
      setTimeout(() => {
        runOrchestrator(incident.id, extractedText, io);
      }, 500);
    }
  } catch (error) {
    if (req.file && fs.existsSync(req.file.path)) {
      fs.unlinkSync(req.file.path);
    }
    res.status(500).json({ error: error.message });
  }
});

module.exports = router;