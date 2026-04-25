const inventoryApi = require('./mockApis/inventoryApi');
const erpApi = require('./mockApis/erpApi');
const documentApi = require('./mockApis/documentApi');
const supplierApi = require('./mockApis/supplierApi');
const notificationApi = require('./mockApis/notificationApi');

const toolMap = {
  check_inventory: inventoryApi.checkInventory,
  freeze_orders: inventoryApi.freezeOrders,
  get_container_details: erpApi.getContainerDetails,
  search_document: documentApi.searchDocument,
  find_alternative_supplier: supplierApi.findAlternativeSupplier,
  send_notification: notificationApi.sendNotification,
  send_email_reply: async (params) => {
    const { recipient, message } = params;
    return {
      success: true,
      sent: true,
      recipient,
      message: message?.slice(0, 100),
      response: `Email reply sent to ${recipient}`
    };
  },
  mark_resolved: async () => {
    return { success: true, status: 'RESOLVED' };
  }
};

async function executeTool(toolName, params, io, incidentId) {
  const toolFn = toolMap[toolName];
  
  if (!toolFn) {
    const error = `Unknown tool: ${toolName}`;
    console.log(`[WorkflowEngine] ${error}`);
    return { success: false, error };
  }

  if (io && incidentId) {
    io.to(incidentId).emit('tool_executing', {
      incidentId,
      tool: toolName,
      params,
      timestamp: new Date().toISOString()
    });
  }

  console.log(`[WorkflowEngine] Executing ${toolName} with params:`, params);
  
  try {
    const result = await toolFn(params);
    const success = result.success !== false && result.found !== false;
    
    if (io && incidentId) {
      io.to(incidentId).emit('tool_result', {
        incidentId,
        tool: toolName,
        result,
        success,
        timestamp: new Date().toISOString()
      });
    }

    console.log(`[WorkflowEngine] Tool ${toolName} completed:`, success ? 'SUCCESS' : 'FAILED');
    return { success, result };
  } catch (error) {
    console.log(`[WorkflowEngine] Tool ${toolName} error:`, error.message);
    
    if (io && incidentId) {
      io.to(incidentId).emit('tool_result', {
        incidentId,
        tool: toolName,
        result: { error: error.message },
        success: false,
        timestamp: new Date().toISOString()
      });
    }
    
    return { success: false, error: error.message };
  }
}

async function executeWorkflow(steps, io, incidentId, store) {
  const results = [];
  
  for (const step of steps) {
    const { tool, params, reason } = step;
    
    const executionResult = await executeTool(tool, params, io, incidentId);
    
    results.push({
      tool,
      params,
      reason,
      result: executionResult.result,
      success: executionResult.success
    });
    
    if (!executionResult.success && tool === 'find_alternative_supplier') {
      console.log(`[WorkflowEngine] Retrying ${tool} after simulated failure...`);
      const retryResult = await executeTool(tool, params, io, incidentId);
      results[results.length - 1] = {
        tool,
        params,
        reason,
        result: retryResult.result,
        success: retryResult.success
      };
    }
  }
  
  return results;
}

module.exports = {
  executeTool,
  executeWorkflow
};