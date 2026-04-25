const express = require('express');
const router = express.Router();
const store = require('../store');

router.get('/', async (req, res) => {
  try {
    const incidents = await store.getAllIncidents();
    res.json({ incidents: incidents || [] });
  } catch (error) {
    console.error('[API] Get incidents error:', error.message);
    res.json({ incidents: [] });
  }
});

router.get('/:id', async (req, res) => {
  try {
    const incident = await store.getIncident(req.params.id);
    if (!incident) {
      return res.status(404).json({ error: 'Incident not found' });
    }
    res.json({ incident });
  } catch (error) {
    console.error('[API] Get incident error:', error.message);
    res.status(404).json({ error: 'Incident not found' });
  }
});

router.post('/:id/human-response', async (req, res) => {
  try {
    const incident = await store.getIncident(req.params.id);
    if (!incident) {
      return res.status(404).json({ error: 'Incident not found' });
    }
    
    const { response } = req.body;
    if (!response) {
      return res.status(400).json({ error: 'Response is required' });
    }
    
    const currentLog = incident.action_log || [];
    currentLog.push({
      type: 'HUMAN_RESPONSE',
      response,
      timestamp: new Date().toISOString()
    });
    
    await store.updateIncident(req.params.id, {
      status: 'IN_PROGRESS',
      action_log: currentLog
    });
    
    res.json({ 
      success: true, 
      message: 'Human response recorded, orchestration resumed',
      incidentId: req.params.id
    });
  } catch (error) {
    console.error('[API] Human response error:', error.message);
    res.status(500).json({ error: error.message });
  }
});

router.put('/:id', async (req, res) => {
  try {
    const incident = await store.getIncident(req.params.id);
    if (!incident) {
      return res.status(404).json({ error: 'Incident not found' });
    }
    
    const updated = await store.updateIncident(req.params.id, req.body);
    res.json({ incident: updated });
  } catch (error) {
    console.error('[API] Update incident error:', error.message);
    res.status(500).json({ error: error.message });
  }
});

module.exports = router;