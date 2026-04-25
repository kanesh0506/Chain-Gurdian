// ChainGuardian Frontend Application

const API_BASE = '';
let socket;
let currentPage = 'dashboard';
let currentIncidentId = null;
let resolvedChart = null;

// Initialize application
document.addEventListener('DOMContentLoaded', () => {
  initSocket();
  initClock();
  initNav();
  initTabs();
  initDropZone();
  loadDashboard();
  lucide.createIcons();
});

// Socket.IO initialization
function initSocket() {
  socket = io();

  socket.on('connect', () => {
    document.getElementById('connectionDot').classList.add('connected');
    document.getElementById('connectionLabel').textContent = 'CONNECTED';
    addLiveEvent('Connected to server', 'connection');
  });

  socket.on('disconnect', () => {
    document.getElementById('connectionDot').classList.remove('connected');
    document.getElementById('connectionLabel').textContent = 'DISCONNECTED';
    addLiveEvent('Disconnected from server', 'connection');
  });

  socket.on('reasoning_step', (data) => {
    if (data.incidentId === currentIncidentId) {
      appendReasoningStep(data.step);
    }
  });

  socket.on('tool_executing', (data) => {
    if (data.incidentId === currentIncidentId) {
      appendToolExecuting(data);
    }
  });

  socket.on('tool_result', (data) => {
    if (data.incidentId === currentIncidentId) {
      appendToolResult(data);
    }
  });

  socket.on('incident_updated', (data) => {
    addLiveEvent(`Incident ${data.incidentId} status: ${data.status}`, 'incident');
    if (currentPage === 'dashboard' || currentPage === 'incidents') {
      loadDashboard();
    }
    if (currentIncidentId === data.incidentId) {
      updateIncidentDetail(data);
    }
  });

  socket.on('human_input_required', (data) => {
    if (data.incidentId === currentIncidentId) {
      showHumanInputBanner(data.question);
    }
  });

  socket.on('live_event', (data) => {
    addLiveEvent(data.message, data.type);
  });
}

// Clock
function initClock() {
  function updateClock() {
    const now = new Date();
    const time = now.toTimeString().split(' ')[0];
    document.getElementById('liveClock').textContent = time;
  }
  updateClock();
  setInterval(updateClock, 1000);
}

// Navigation
function initNav() {
  document.querySelectorAll('.nav-item').forEach(item => {
    item.addEventListener('click', () => {
      const page = item.dataset.page;
      navigateTo(page);
    });
  });
}

function navigateTo(page) {
  document.querySelectorAll('.nav-item').forEach(item => {
    item.classList.toggle('active', item.dataset.page === page);
  });

  document.querySelectorAll('.page').forEach(p => {
    p.classList.remove('active');
  });

  document.getElementById(page)?.classList.add('active');
  currentPage = page;

  if (page === 'dashboard') {
    loadDashboard();
  } else if (page === 'incidents') {
    loadIncidents();
  } else if (page === 'inventory') {
    loadInventory();
  }

  lucide.createIcons();
}

// Tabs for ingest page
function initTabs() {
  document.querySelectorAll('.ingest-tab').forEach(tab => {
    tab.addEventListener('click', () => {
      document.querySelectorAll('.ingest-tab').forEach(t => t.classList.remove('active'));
      tab.classList.add('active');

      const tabName = tab.dataset.tab;
      document.getElementById('ingestFormPaste').style.display = tabName === 'paste' ? 'block' : 'none';
      document.getElementById('ingestFormUpload').style.display = tabName === 'upload' ? 'block' : 'none';
      document.getElementById('ingestFormScenarios').style.display = tabName === 'scenarios' ? 'block' : 'none';
    });
  });
}

// Drop zone for file upload
function initDropZone() {
  const dropZone = document.getElementById('dropZone');
  const fileInput = document.getElementById('fileInput');

  if (dropZone && fileInput) {
    dropZone.addEventListener('click', () => fileInput.click());

    dropZone.addEventListener('dragover', (e) => {
      e.preventDefault();
      dropZone.classList.add('dragover');
    });

    dropZone.addEventListener('dragleave', () => {
      dropZone.classList.remove('dragover');
    });

    dropZone.addEventListener('drop', (e) => {
      e.preventDefault();
      dropZone.classList.remove('dragover');
      if (e.dataTransfer.files.length) {
        handleFileSelect(e.dataTransfer.files[0]);
      }
    });

    fileInput.addEventListener('change', () => {
      if (fileInput.files.length) {
        handleFileSelect(fileInput.files[0]);
      }
    });
  }
}

function handleFileSelect(file) {
  document.getElementById('fileName').textContent = `Selected: ${file.name}`;
  document.getElementById('filePreview').style.display = 'block';
  document.getElementById('uploadBtn').style.display = 'block';
}

// Dashboard loading
async function loadDashboard() {
  try {
    const [statsRes, incidentsRes, inventoryRes] = await Promise.all([
      fetch(`${API_BASE}/api/dashboard-stats`),
      fetch(`${API_BASE}/api/incidents`),
      fetch(`${API_BASE}/api/inventory`)
    ]);

    const stats = await statsRes.json();
    const incidentsData = await incidentsRes.json();
    const inventoryData = await inventoryRes.json();

    animateNumber('kpiTotalIncidents', stats?.totalIncidents || 0);
    animateNumber('kpiResolvedToday', stats?.resolvedToday || 0);
    animateNumber('kpiCriticalActive', stats?.criticalActive || 0);
    document.getElementById('kpiAvgResolution').innerHTML = `${stats?.avgResolutionTime || 0}<span style="font-size:14px;color:var(--text-secondary)">min</span>`;

    const activeIncidents = (incidentsData?.incidents || []).filter(i => i.status !== 'RESOLVED' && i.status !== 'FAILED');
    renderIncidentList('activeIncidentsList', activeIncidents);

    renderInventoryRiskTable('inventoryRiskTable', inventoryData?.inventory || []);
  } catch (error) {
    console.error('Failed to load dashboard:', error);
  }
}

// Incidents loading
async function loadIncidents() {
  try {
    const res = await fetch(`${API_BASE}/api/incidents`);
    const data = await res.json();
    renderIncidentList('allIncidentsList', data?.incidents || []);
  } catch (error) {
    console.error('Failed to load incidents:', error);
  }
}

// Inventory loading
async function loadInventory() {
  try {
    const res = await fetch(`${API_BASE}/api/inventory`);
    const data = await res.json();
    renderFullInventoryTable('fullInventoryTable', data?.inventory || []);
  } catch (error) {
    console.error('Failed to load inventory:', error);
  }
}

// Render incident list
function renderIncidentList(containerId, incidents) {
  const container = document.getElementById(containerId);
  if (!incidents || incidents.length === 0) {
    container.innerHTML = `
      <div class="empty-state">
        <div class="empty-state-icon">dY"-</div>
        <p>No incidents</p>
      </div>
    `;
    return;
  }

  container.innerHTML = incidents.map(incident => {
    const severity = incident.severity || 'UNKNOWN';
    const time = formatTime(incident.createdAt);
    return `
      <div class="incident-row ${incident.status === 'IN_PROGRESS' ? 'active' : ''} ${severity === 'CRITICAL' ? 'critical' : ''}" onclick="viewIncident('${incident.id}')">
        <span class="severity-badge ${severity.toLowerCase()}">${severity}</span>
        <span class="incident-id">${incident.id}</span>
        <span class="incident-summary">${incident.resolutionSummary || 'Analyzing...'}</span>
        <span class="incident-time">${time}</span>
        <span class="status-pill ${incident.status.toLowerCase()}">${formatStatus(incident.status)}</span>
      </div>
    `;
  }).join('');
}

// Render inventory risk table (dashboard)
function renderInventoryRiskTable(containerId, inventory) {
  const container = document.getElementById(containerId);
  if (!inventory) {
    container.innerHTML = '<tr><td colspan="5">No data</td></tr>';
    return;
  }

  container.innerHTML = inventory.map(item => {
    const status = item.daysRemaining <= 2 ? 'critical' : item.daysRemaining <= 7 ? 'at-risk' : 'healthy';
    return `
      <tr class="${status === 'critical' ? 'critical' : status === 'at-risk' ? 'at-risk' : ''}">
        <td style="font-family:'IBM Plex Mono',monospace;">${item.sku}</td>
        <td>${item.name}</td>
        <td>${item.stock.toLocaleString()}</td>
        <td>${item.daysRemaining}</td>
        <td><span class="stock-badge ${status}">${status.toUpperCase()}</span></td>
      </tr>
    `;
  }).join('');
}

// Render full inventory table
function renderFullInventoryTable(containerId, inventory) {
  const container = document.getElementById(containerId);
  if (!inventory) {
    container.innerHTML = '<tr><td colspan="8">No data</td></tr>';
    return;
  }

  container.innerHTML = inventory.map(item => {
    const status = item.daysRemaining <= 2 ? 'critical' : item.daysRemaining <= 7 ? 'at-risk' : 'healthy';
    return `
      <tr class="${status === 'critical' ? 'critical' : status === 'at-risk' ? 'at-risk' : ''}">
        <td style="font-family:'IBM Plex Mono',monospace;">${item.sku}</td>
        <td>${item.name}</td>
        <td>${item.stock.toLocaleString()}</td>
        <td>${item.unit}</td>
        <td>${item.daysRemaining}</td>
        <td>${item.reorderPoint.toLocaleString()}</td>
        <td><span class="stock-badge ${status}">${status.toUpperCase()}</span></td>
        <td>
          ${status === 'critical' ? `<button class="btn btn-warning" onclick="requestEmergencyRestock('${item.sku}')">Restock</button>` : ''}
        </td>
      </tr>
    `;
  }).join('');
}

// View incident detail
async function viewIncident(incidentId) {
  currentIncidentId = incidentId;
  socket.emit('join_incident', incidentId);

  document.querySelectorAll('.nav-item').forEach(item => item.classList.remove('active'));
  document.querySelectorAll('.page').forEach(p => p.classList.remove('active'));
  document.getElementById('incidentDetail').classList.add('active');
  currentPage = 'incidentDetail';

  try {
    const res = await fetch(`${API_BASE}/api/incidents/${incidentId}`);
    const data = await res.json();

    if (data.incident) {
      const incident = data.incident;
      document.getElementById('detailId').textContent = incident.id;
      document.getElementById('detailSource').textContent = incident.source;
      document.getElementById('detailSender').textContent = incident.sender;
      document.getElementById('detailCreated').textContent = formatDateTime(incident.createdAt);
      document.getElementById('detailRawInput').textContent = incident.content;

      const severity = incident.severity || 'UNKNOWN';
      document.getElementById('detailSeverity').innerHTML = `<span class="severity-badge ${severity.toLowerCase()}">${severity}</span>`;

      if (incident.issues && incident.issues.length > 0) {
        document.getElementById('detailIssues').innerHTML = incident.issues.map((issue, idx) => `
          <div class="issue-item">
            <span class="issue-number">${idx + 1}</span>
            <span class="issue-text">${issue}</span>
          </div>
        `).join('');
      } else {
        document.getElementById('detailIssues').innerHTML = '<div class="empty-state"><p>No issues identified yet</p></div>';
      }

      document.getElementById('reasoningStream').innerHTML = '';

      if (incident.actionLog && incident.actionLog.length > 0) {
        incident.actionLog.forEach(log => {
          if (log.iteration) {
            appendReasoningStep({
              type: 'REASONING',
              content: log.reason || 'Executing actions...',
              timestamp: log.timestamp
            });
          }
        });
      }

      if (incident.status === 'PENDING_HUMAN') {
        document.getElementById('humanInputBanner').style.display = 'block';
        document.getElementById('humanInputQuestion').textContent = incident.resolutionSummary || 'Human input required';
      } else {
        document.getElementById('humanInputBanner').style.display = 'none';
      }
    }
  } catch (error) {
    console.error('Failed to load incident:', error);
  }

  lucide.createIcons();
}

// Append reasoning step to stream
function appendReasoningStep(step) {
  const container = document.getElementById('reasoningStream');
  if (!container) return;

  const time = formatTime(step.timestamp);
  let typeClass = 'type-reasoning';

  if (step.type === 'REASONING') typeClass = 'type-reasoning';
  else if (step.type === 'START') typeClass = 'type-start';
  else if (step.type === 'RESOLVED') typeClass = 'type-resolved';
  else if (step.type === 'ERROR') typeClass = 'type-error';

  const html = `
    <div class="reasoning-step ${typeClass}">
      <div class="reasoning-step-time">[${time}] ${step.type === 'REASONING' ? 'dY REASONING' : step.type === 'START' ? 'dYs STARTED' : step.type === 'RESOLVED' ? 'dY RESOLVED' : step.type === 'ERROR' ? 'dY ERROR' : ''}</div>
      <div class="reasoning-step-content">${escapeHtml(step.content)}</div>
    </div>
  `;

  container.insertAdjacentHTML('beforeend', html);
  container.scrollTop = container.scrollHeight;
}

// Append tool executing
function appendToolExecuting(data) {
  const container = document.getElementById('reasoningStream');
  if (!container) return;

  const time = formatTime(data.timestamp);
  const html = `
    <div class="reasoning-step type-tool-execute">
      <div class="reasoning-step-time">[${time}] dY Executing</div>
      <div class="reasoning-step-content">Tool: ${data.tool}\nParams: ${JSON.stringify(data.params, null, 2)}</div>
    </div>
  `;

  container.insertAdjacentHTML('beforeend', html);
  container.scrollTop = container.scrollHeight;
}

// Append tool result
function appendToolResult(data) {
  const container = document.getElementById('reasoningStream');
  if (!container) return;

  const time = formatTime(data.timestamp);
  const icon = data.success ? 'dY' : 'dY';
  const typeClass = data.success ? 'type-tool-success' : 'type-tool-failed';

  const html = `
    <div class="reasoning-step ${typeClass}">
      <div class="reasoning-step-time">[${time}] ${icon} RESULT</div>
      <div class="reasoning-step-content">${JSON.stringify(data.result, null, 2)}</div>
    </div>
  `;

  container.insertAdjacentHTML('beforeend', html);
  container.scrollTop = container.scrollHeight;
}

// Show human input banner
function showHumanInputBanner(question) {
  document.getElementById('humanInputBanner').style.display = 'block';
  document.getElementById('humanInputQuestion').textContent = question;
}

// Submit human response
async function submitHumanResponse() {
  const response = document.getElementById('humanResponseInput').value;
  if (!response || !currentIncidentId) return;

  try {
    await fetch(`${API_BASE}/api/incidents/${currentIncidentId}/human-response`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ response })
    });

    document.getElementById('humanResponseInput').value = '';
    document.getElementById('humanInputBanner').style.display = 'none';
  } catch (error) {
    console.error('Failed to submit human response:', error);
  }
}

// Submit ingest
async function submitIngest() {
  const source = document.getElementById('ingestSource').value;
  const sender = document.getElementById('ingestSender').value || 'Unknown';
  const content = document.getElementById('ingestContent').value;

  if (!content) {
    alert('Please enter message content');
    return;
  }

  if (!/^[\x20-\x7E\s]*$/.test(content) && content.length > 5000) {
    alert('Content appears to contain non-text data. Please paste plain text only. Images are not supported.');
    return;
  }

  showIngestProcessing();

  try {
    const res = await fetch(`${API_BASE}/api/ingest`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ source, content, sender })
    });

    const data = await res.json();

    if (data.incidentId) {
      setTimeout(() => {
        viewIncident(data.incidentId);
      }, 1500);
    }
  } catch (error) {
    console.error('Failed to submit ingest:', error);
    navigateTo('ingest');
  }
}

// Submit file upload
async function submitUpload() {
  const fileInput = document.getElementById('fileInput');
  if (!fileInput.files.length) return;

  const formData = new FormData();
  formData.append('file', fileInput.files[0]);

  showIngestProcessing();

  try {
    const res = await fetch(`${API_BASE}/api/upload`, {
      method: 'POST',
      body: formData
    });

    const data = await res.json();

    if (data.incidentId) {
      setTimeout(() => {
        viewIncident(data.incidentId);
      }, 1500);
    }
  } catch (error) {
    console.error('Failed to upload file:', error);
    navigateTo('ingest');
  }
}

// Show ingest processing page
function showIngestProcessing() {
  document.querySelectorAll('.page').forEach(p => p.classList.remove('active'));
  document.getElementById('ingestProcessing').classList.add('active');
}

// Launch demo scenario
function launchScenario(scenarioNum) {
  const scenarios = {
    1: {
      source: 'email',
      sender: 'Ahmad, Freight Ops',
      content: "Hey, just to let u know - vessel docked at Port Klang around 6am but container X772 got flagged by customs. they're saying the FDA cert is missing or expired. also the dock guys reported 2 pallets at the back got water damage, looks like a leak somewhere. ETA to clear is unknown right now. gonna keep u posted. - Ahmad, Freight Ops"
    },
    2: {
      source: 'whatsapp',
      sender: 'Warehouse Team',
      content: "URGENT: N95 respirators at critical level! Only 340 units left which is barely 1 day of stock. We need emergency restock ASAP. Please escalate to procurement immediately. This is for hospital allocations next week."
    },
    3: {
      source: 'email',
      sender: 'Port Operations',
      content: "SEVERE WEATHER ALERT: Multiple ports experiencing delays - Port Klang, Tanjung Pelepas, and Singapore all reporting vessel backlogs due to typhoon conditions. MV Straits Pioneer delayed 48hrs, MV Eastern Star held at anchor. Expect cascading delays on multiple containers including X772 and B441. Please advise on alternative routing."
    }
  };

  const scenario = scenarios[scenarioNum];
  if (scenario) {
    document.getElementById('ingestSource').value = scenario.source;
    document.getElementById('ingestSender').value = scenario.sender;
    document.getElementById('ingestContent').value = scenario.content;

    document.querySelectorAll('.ingest-tab').forEach(t => t.classList.remove('active'));
    document.querySelector('.ingest-tab[data-tab="paste"]').classList.add('active');
    document.getElementById('ingestFormPaste').style.display = 'block';
    document.getElementById('ingestFormUpload').style.display = 'none';
    document.getElementById('ingestFormScenarios').style.display = 'none';

    submitIngest();
  }
}

// Request emergency restock
function requestEmergencyRestock(sku) {
  document.querySelectorAll('.ingest-tab').forEach(t => t.classList.remove('active'));
  document.querySelector('.ingest-tab[data-tab="paste"]').classList.add('active');
  document.getElementById('ingestFormPaste').style.display = 'block';
  document.getElementById('ingestFormUpload').style.display = 'none';
  document.getElementById('ingestFormScenarios').style.display = 'none';

  document.getElementById('ingestSource').value = 'manual';
  document.getElementById('ingestSender').value = 'System';
  document.getElementById('ingestContent').value = `Emergency restock needed for ${sku} - critical stock level. Immediate supplier activation required.`;

  navigateTo('ingest');
}

// Update incident detail
function updateIncidentDetail(data) {
  if (currentIncidentId === data.incidentId) {
    document.getElementById('detailSeverity').innerHTML = data.severity 
      ? `<span class="severity-badge ${data.severity.toLowerCase()}">${data.severity}</span>` 
      : '';
  }
}

// Copy log
function copyLog() {
  const container = document.getElementById('reasoningStream');
  if (container) {
    navigator.clipboard.writeText(container.innerText);
  }
}

// Live events
function addLiveEvent(message, type) {
  const container = document.getElementById('liveFeedEvents');
  if (!container) return;

  const time = new Date().toTimeString().split(' ')[0].slice(0, 5);
  const html = `
    <div class="live-event">
      <span class="live-event-time">${time}</span>
      <span class="live-event-message">${escapeHtml(message)}</span>
    </div>
  `;

  container.insertAdjacentHTML('afterbegin', html);

  const events = container.querySelectorAll('.live-event');
  events.forEach((event, idx) => {
    if (idx >= 10) event.remove();
  });
}

// Utility functions
function formatTime(timestamp) {
  if (!timestamp) return '--:--';
  return new Date(timestamp).toTimeString().split(' ')[0].slice(0, 5);
}

function formatDateTime(timestamp) {
  if (!timestamp) return '-';
  const date = new Date(timestamp);
  return date.toLocaleDateString() + ' ' + date.toTimeString().split(' ')[0].slice(0, 5);
}

function formatStatus(status) {
  const map = {
    'IN_PROGRESS': 'IN PROGRESS',
    'PENDING_HUMAN': 'PENDING',
    'RESOLVED': 'RESOLVED',
    'FAILED': 'FAILED'
  };
  return map[status] || status;
}

function escapeHtml(text) {
  if (!text) return '';
  return text.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
}

function animateNumber(elementId, target) {
  const element = document.getElementById(elementId);
  if (!element) return;

  const duration = 500;
  const start = 0;
  const startTime = performance.now();

  function update(currentTime) {
    const elapsed = currentTime - startTime;
    const progress = Math.min(elapsed / duration, 1);
    const value = Math.floor(progress * (target - start) + start);
    element.textContent = value;

    if (progress < 1) {
      requestAnimationFrame(update);
    }
  }

  requestAnimationFrame(update);
}