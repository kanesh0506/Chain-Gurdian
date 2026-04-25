const store = require('./store');
const { executeTool, executeWorkflow } = require('./workflowEngine');

const SYSTEM_PROMPT = `You are ChainGuardian's Crisis Orchestrator, an expert supply chain AI. Your job is to analyze disruptions and autonomously resolve them using the tools available to you.

You MUST respond ONLY in valid JSON matching this schema:
{
  "reasoning": "Your internal chain-of-thought explaining what you understand and what you plan to do next (be detailed, this is shown to the user)",
  "severity": "CRITICAL | HIGH | MEDIUM | LOW",
  "issues": ["array of distinct problems identified"],
  "nextActions": [
    {
      "tool": "tool_name",
      "params": { ...tool parameters },
      "reason": "Why you are calling this tool now"
    }
  ],
  "requiresHumanInput": false,
  "humanInputRequest": null,
  "resolutionStatus": "IN_PROGRESS | PENDING_HUMAN | RESOLVED | FAILED",
  "summary": "One sentence status summary"
}

Available tools: check_inventory, freeze_orders, get_container_details, search_document, find_alternative_supplier, send_notification, send_email_reply, mark_resolved.

When you call a tool, the result will be fed back to you in the next turn. Continue reasoning until resolutionStatus is RESOLVED, PENDING_HUMAN, or FAILED.`;

const MAX_ITERATIONS = 8;

function getApiKey() {
  return process.env.ILMU_API_KEY;
}

function getModel() {
  return process.env.ILMU_MODEL || 'default';
}

function parseIlmuResponse(text) {
  const jsonMatch = text.match(/\{[\s\S]*\}/);
  if (!jsonMatch) {
    throw new Error('No JSON found in response');
  }
  return JSON.parse(jsonMatch[0]);
}

async function callIlmu(conversation, systemInstruction) {
  const validHistory = conversation.filter(msg => {
    const text = msg.content || msg.text;
    return text && text.trim().length > 0;
  });

  const messages = [
    { role: 'system', content: systemInstruction },
    ...validHistory.map(msg => ({
      role: msg.role,
      content: msg.content || msg.text
    }))
  ];

  console.log('[ILMU] Sending request with', messages.length, 'messages');
  if (messages.length > 1) {
    console.log('[ILMU] Last message preview:', messages[messages.length - 1].content.slice(0, 100));
  }

  const apiKey = getApiKey();
  if (!apiKey) {
    throw new Error('ILMU_API_KEY not configured');
  }

  const response = await fetch('https://api.ilmu.ai/v1/chat/completions', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'Authorization': `Bearer ${apiKey}`
    },
    body: JSON.stringify({
      model: getModel(),
      messages: messages,
      temperature: 0.3,
      max_tokens: 1500
    })
  });

  if (!response.ok) {
    const errorText = await response.text();
    console.error('[ILMU] API error:', response.status, errorText);
    throw new Error(`Ilmu.ai API error: ${response.status}`);
  }

  const data = await response.json();

  if (!data.choices || !data.choices[0]) {
    throw new Error('No response content from Ilmu.ai API');
  }

  const content = data.choices[0].message.content;
  return content;
}

async function runOrchestrator(incidentId, initialContent, io) {
  const incident = await store.getIncident(incidentId);
  if (!incident) {
    throw new Error(`Incident ${incidentId} not found`);
  }

  let sanitizedContent = initialContent;
  
  const imagePatterns = [
    /data:image/,
    /base64,/i,
    /\x00/,
    /<img/i,
    /src=["']/i,
    /https?:\/\/.*\.(jpg|jpeg|png|gif|webp|bmp)/i
  ];
  
  for (const pattern of imagePatterns) {
    if (pattern.test(sanitizedContent)) {
      console.log(`[ILMU] Detected image data pattern: ${pattern}. Rejecting.`);
      io.to(incidentId).emit('reasoning_step', {
        incidentId,
        step: {
          type: 'ERROR',
          content: 'Images are not supported. Please paste plain text only or upload a PDF/DOCX file.',
          timestamp: new Date().toISOString()
        }
      });
      await store.updateIncident(incidentId, {
        status: 'FAILED',
        resolution_summary: 'Rejected: Image content not supported'
      });
      return;
    }
  }

  const apiKey = getApiKey();
  if (!apiKey) {
    console.log(`[ILMU Orchestrator] Error: API key not configured`);
    io.to(incidentId).emit('incident_updated', {
      incidentId,
      status: 'FAILED',
      severity: 'CRITICAL',
      summary: 'AI Engine Error: ILMU_API_KEY not configured'
    });
    await store.updateIncident(incidentId, {
      status: 'FAILED',
      resolution_summary: 'AI Engine Error - API key not configured'
    });
    return;
  }

  const conversation = [];
  const userMessage = `Analyze this supply chain disruption and resolve it:\n\n${sanitizedContent}`;
  conversation.push({ role: 'user', content: userMessage });

  let iterations = 0;
  let lastResponse = null;
  
  io.to(incidentId).emit('reasoning_step', {
    incidentId,
    step: {
      type: 'START',
      content: 'Starting AI analysis...',
      timestamp: new Date().toISOString()
    }
  });

  while (iterations < MAX_ITERATIONS) {
    iterations++;
    console.log(`[ILMU] Iteration ${iterations}/${MAX_ITERATIONS}`);

    try {
      const text = await callIlmu(conversation, SYSTEM_PROMPT);
      console.log(`[ILMU] Response:`, text.slice(0, 200) + '...');
      
      let parsed;
      try {
        parsed = parseIlmuResponse(text);
      } catch (parseError) {
        console.log(`[ILMU] JSON parse error, retrying...`);
        conversation.push({ role: 'assistant', content: text });
        conversation.push({ role: 'user', content: 'Your previous response was not valid JSON. Please respond only with valid JSON.' });
        continue;
      }

      lastResponse = parsed;

      io.to(incidentId).emit('reasoning_step', {
        incidentId,
        step: {
          type: 'REASONING',
          content: parsed.reasoning,
          timestamp: new Date().toISOString()
        }
      });

      await store.updateIncident(incidentId, {
        severity: parsed.severity,
        issues: parsed.issues,
        resolution_summary: parsed.summary
      });

      io.to(incidentId).emit('incident_updated', {
        incidentId,
        status: parsed.resolutionStatus,
        severity: parsed.severity,
        summary: parsed.summary
      });

      if (parsed.requiresHumanInput) {
        io.to(incidentId).emit('human_input_required', {
          incidentId,
          question: parsed.humanInputRequest
        });
        await store.updateIncident(incidentId, {
          status: 'PENDING_HUMAN'
        });
        return;
      }

      if (parsed.resolutionStatus === 'RESOLVED' || parsed.resolutionStatus === 'FAILED') {
        await store.updateIncident(incidentId, {
          status: parsed.resolutionStatus,
          resolution_summary: parsed.summary
        });
        io.to(incidentId).emit('reasoning_step', {
          incidentId,
          step: {
            type: 'RESOLVED',
            content: `Resolution complete: ${parsed.summary}`,
            timestamp: new Date().toISOString()
          }
        });
        return;
      }

      if (parsed.nextActions && parsed.nextActions.length > 0) {
        const currentIncident = await store.getIncident(incidentId);
        const currentLog = currentIncident.action_log || [];
        currentLog.push({
          iteration: iterations,
          actions: parsed.nextActions,
          timestamp: new Date().toISOString()
        });
        await store.updateIncident(incidentId, { action_log: currentLog });

        for (const action of parsed.nextActions) {
          const toolResult = await executeTool(action.tool, action.params, io, incidentId);
          
          conversation.push({ role: 'assistant', content: text });
          conversation.push({ 
            role: 'user', 
            content: `Tool ${action.tool} result: ${JSON.stringify(toolResult.result)}` 
          });
        }
      }

    } catch (error) {
      console.log(`[ILMU] Error: ${error.message}`);
      io.to(incidentId).emit('reasoning_step', {
        incidentId,
        step: {
          type: 'ERROR',
          content: `AI Error: ${error.message}`,
          timestamp: new Date().toISOString()
        }
      });
      
      await store.updateIncident(incidentId, {
        status: 'FAILED',
        resolution_summary: `AI Error: ${error.message}`
      });
      
      io.to(incidentId).emit('incident_updated', {
        incidentId,
        status: 'FAILED',
        summary: error.message
      });
      
      return;
    }
  }

  if (iterations >= MAX_ITERATIONS) {
    await store.updateIncident(incidentId, {
      status: 'FAILED',
      resolution_summary: 'Max iterations reached'
    });
    io.to(incidentId).emit('incident_updated', {
      incidentId,
      status: 'FAILED',
      summary: 'Max iterations reached'
    });
  }
}

module.exports = {
  runOrchestrator
};