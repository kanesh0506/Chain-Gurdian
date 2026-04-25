const { createClient } = require('@supabase/supabase-js');
const { v4: uuidv4 } = require('uuid');

const supabaseUrl = process.env.SUPABASE_URL;
const supabaseKey = process.env.SUPABASE_ANON_KEY;

const supabase = createClient(supabaseUrl, supabaseKey);

console.log('[ChainGuardian] Connected to Supabase');

function mapInventoryItem(item) {
  if (!item) return null;
  return {
    sku: item.sku,
    name: item.name,
    stock: item.stock,
    unit: item.unit,
    daysRemaining: item.days_remaining,
    reorderPoint: item.reorder_point,
    updatedAt: item.updated_at
  };
}

function mapContainer(item) {
  if (!item) return null;
  return {
    id: item.id,
    vessel: item.vessel,
    port: item.port,
    products: item.products,
    status: item.status,
    estimatedValue: item.estimated_value,
    updatedAt: item.updated_at
  };
}

function mapDocument(item) {
  if (!item) return null;
  return {
    id: item.id,
    type: item.type,
    product: item.product,
    expiry: item.expiry,
    url: item.url,
    status: item.status,
    createdAt: item.created_at
  };
}

function mapSupplier(item) {
  if (!item) return null;
  return {
    id: item.id,
    name: item.name,
    product: item.product,
    leadTime: item.lead_time,
    contact: item.contact,
    pricePerUnit: item.price_per_unit,
    createdAt: item.created_at
  };
}

function mapIncident(item) {
  if (!item) return null;
  return {
    id: item.id,
    source: item.source,
    content: item.content,
    sender: item.sender,
    status: item.status,
    severity: item.severity,
    issues: item.issues,
    actionLog: item.action_log,
    reasoningHistory: item.reasoning_history,
    resolutionSummary: item.resolution_summary,
    createdAt: item.created_at,
    updatedAt: item.updated_at
  };
}

const store = {
  supabase,

  async initializeSeedData() {
    const { data: existingInventory } = await supabase.from('inventory').select('sku');
    
    if (!existingInventory || existingInventory.length === 0) {
      console.log('[ChainGuardian] Seeding initial data...');
      
      await supabase.from('inventory').upsert([
        { sku: 'PROD-001', name: 'Pharmaceutical Grade Ethanol', stock: 1200, unit: 'litres', days_remaining: 2, reorder_point: 5000 },
        { sku: 'PROD-002', name: 'Medical Gloves (Box/100)', stock: 8400, unit: 'boxes', days_remaining: 14, reorder_point: 2000 },
        { sku: 'PROD-003', name: 'N95 Respirators', stock: 340, unit: 'units', days_remaining: 1, reorder_point: 1000 },
        { sku: 'PROD-004', name: 'IV Saline Bags (500ml)', stock: 22000, unit: 'bags', days_remaining: 30, reorder_point: 5000 },
      ]);

      await supabase.from('containers').upsert([
        { id: 'X772', vessel: 'MV Straits Pioneer', port: 'Port Klang', products: ['PROD-001', 'PROD-003'], status: 'HELD', estimated_value: 485000 },
        { id: 'B441', vessel: 'MV Eastern Star', port: 'Port of Tanjung Pelepas', products: ['PROD-002'], status: 'IN_TRANSIT', estimated_value: 120000 },
      ]);

      await supabase.from('documents').upsert([
        { id: 'FDA-CERT-PROD001-2026', type: 'FDA Certificate', product: 'PROD-001', expiry: '2027-01-15', url: '/docs/fda_cert_prod001.pdf', status: 'VALID' },
        { id: 'MSDS-PROD001', type: 'Material Safety Data Sheet', product: 'PROD-001', status: 'VALID' },
      ]);

      await supabase.from('suppliers').upsert([
        { name: 'BioSynth Malaysia Sdn Bhd', product: 'PROD-001', lead_time: '48hrs', contact: 'procurement@biosynth.com.my', price_per_unit: 12.50 },
        { name: 'ChemTrade Asia Pacific', product: 'PROD-001', lead_time: '72hrs', contact: 'sales@chemtrade-ap.com', price_per_unit: 14.00 },
        { name: 'MedSupply Global', product: 'PROD-003', lead_time: '24hrs', contact: 'orders@medsupply.global', price_per_unit: 0.85 },
        { name: 'Asia Pacific Surgical', product: 'PROD-003', lead_time: '48hrs', contact: 'procure@apsurgical.com', price_per_unit: 0.92 },
      ]);

      console.log('[ChainGuardian] Seed data created');
    }
  },

  async createIncident(source, content, sender) {
    const id = `INC-${uuidv4().slice(0, 8).toUpperCase()}`;
    const incident = {
      id,
      source,
      content,
      sender,
      status: 'IN_PROGRESS',
      severity: null,
      issues: [],
      action_log: [],
      reasoning_history: [],
      resolution_summary: null,
      created_at: new Date().toISOString(),
      updated_at: new Date().toISOString()
    };

    const { data, error } = await supabase.from('incidents').insert(incident).select().single();
    
    if (error) throw error;
    console.log(`[ChainGuardian] Incident ${id} created`);
    return data;
  },

  async getIncident(id) {
    const { data, error } = await supabase.from('incidents').select('*').eq('id', id).single();
    if (error && error.code !== 'PGRST116') throw error;
    return mapIncident(data);
  },

  async getAllIncidents() {
    try {
      const { data, error } = await supabase
        .from('incidents')
        .select('*')
        .order('created_at', { ascending: false });
      if (error) throw error;
      return (data || []).map(mapIncident);
    } catch (error) {
      console.error('[Store] getAllIncidents error:', error.message);
      return [];
    }
  },

  async updateIncident(id, updates) {
    updates.updated_at = new Date().toISOString();
    const { data, error } = await supabase.from('incidents').update(updates).eq('id', id).select().single();
    if (error) throw error;
    return data;
  },

  async getInventory(sku) {
    const { data, error } = await supabase.from('inventory').select('*').eq('sku', sku).single();
    if (error && error.code !== 'PGRST116') throw error;
    return mapInventoryItem(data);
  },

  async getAllInventory() {
    try {
      const { data, error } = await supabase.from('inventory').select('*').order('sku');
      if (error) throw error;
      return (data || []).map(mapInventoryItem);
    } catch (error) {
      console.error('[Store] getAllInventory error:', error.message);
      return [];
    }
  },

  async freezeOrders(sku, quantity) {
    const orderId = `${sku}-${Date.now()}`;
    const { data, error } = await supabase.from('frozen_orders').insert({
      id: orderId,
      sku,
      quantity,
      frozen_at: new Date().toISOString()
    }).select().single();
    
    if (error) throw error;
    return { success: true, orderId, sku, quantity };
  },

  async getContainer(id) {
    const { data, error } = await supabase.from('containers').select('*').eq('id', id).single();
    if (error && error.code !== 'PGRST116') throw error;
    return mapContainer(data);
  },

  async getAllContainers() {
    const { data, error } = await supabase.from('containers').select('*').order('id');
    if (error) throw error;
    return (data || []).map(mapContainer);
  },

  async searchDocument(type, productSku) {
    let query = supabase.from('documents').select('*');
    if (type) {
      query = query.ilike('type', `%${type}%`);
    }
    if (productSku) {
      query = query.eq('product', productSku);
    }
    const { data, error } = await query.single();
    if (error && error.code !== 'PGRST116') return null;
    return mapDocument(data);
  },

  async getAllDocuments() {
    const { data, error } = await supabase.from('documents').select('*').order('id');
    if (error) throw error;
    return (data || []).map(mapDocument);
  },

  async findSuppliers(productSku) {
    const { data, error } = await supabase.from('suppliers').select('*').eq('product', productSku);
    if (error) throw error;
    return (data || []).map(mapSupplier);
  },

  async addNotification(channel, recipient, message) {
    const { data, error } = await supabase.from('notifications').insert({
      channel,
      recipient,
      message,
      sent_at: new Date().toISOString()
    }).select().single();
    
    if (error) throw error;
    console.log(`[ChainGuardian] Notification sent: ${channel} to ${recipient}`);
    return data;
  },

  async addReasoningStep(incidentId, stepType, content, metadata = {}) {
    const { data, error } = await supabase.from('reasoning_steps').insert({
      incident_id: incidentId,
      step_type: stepType,
      content,
      metadata
    }).select().single();
    
    if (error) throw error;
    return data;
  },

  async getReasoningSteps(incidentId) {
    const { data, error } = await supabase
      .from('reasoning_steps')
      .select('*')
      .eq('incident_id', incidentId)
      .order('created_at', { ascending: true });
    if (error) throw error;
    return data || [];
  },

  async getDashboardStats() {
    try {
      const { data: allIncidents, error: incError } = await supabase.from('incidents').select('*');
      if (incError) throw incError;

      const incidents = allIncidents || [];
      const today = new Date().toISOString().split('T')[0];
      
      const resolvedToday = incidents.filter(i => 
        i.status === 'RESOLVED' && i.updated_at && i.updated_at.startsWith(today)
      ).length;
      
      const criticalActive = incidents.filter(i => 
        i.status === 'IN_PROGRESS' && i.severity === 'CRITICAL'
      ).length;

      const { data: inventory } = await supabase.from('inventory').select('*');
      const lowStockItems = (inventory || []).filter(i => i.days_remaining <= 7);
      
      let avgResolutionTime = 0;
      const resolvedIncidents = incidents.filter(i => i.status === 'RESOLVED' && i.action_log?.length > 0);
      if (resolvedIncidents.length > 0) {
        const totalTime = resolvedIncidents.reduce((sum, i) => {
          const start = new Date(i.created_at).getTime();
          const end = new Date(i.updated_at).getTime();
          return sum + (end - start);
        }, 0);
        avgResolutionTime = (totalTime / resolvedIncidents.length / 60000).toFixed(1);
      }

      return {
        totalIncidents: incidents.length,
        resolvedToday,
        criticalActive,
        avgResolutionTime: parseFloat(avgResolutionTime),
        inventoryAlerts: lowStockItems.length
      };
    } catch (error) {
      console.error('[Store] getDashboardStats error:', error.message);
      return {
        totalIncidents: 0,
        resolvedToday: 0,
        criticalActive: 0,
        avgResolutionTime: 0,
        inventoryAlerts: 0
      };
    }
  }
};

module.exports = store;