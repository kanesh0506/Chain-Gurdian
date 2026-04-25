require('dotenv').config();
const { createClient } = require('@supabase/supabase-js');

const supabaseUrl = process.env.SUPABASE_URL;
const supabaseKey = process.env.SUPABASE_ANON_KEY;
const supabase = createClient(supabaseUrl, supabaseKey);

async function seedAllData() {
  console.log('Seeding all data to Supabase...\n');

  // Clear existing data first (in case of duplicates)
  await supabase.from('inventory').delete().neq('sku', 'xxx');
  await supabase.from('containers').delete().neq('id', 'xxx');
  await supabase.from('documents').delete().neq('id', 'xxx');
  await supabase.from('suppliers').delete().neq('id', 'xxx');
  console.log('Cleared existing data');

  // Seed Inventory
  const inventoryData = [
    { sku: 'PROD-001', name: 'Pharmaceutical Grade Ethanol', stock: 1200, unit: 'litres', days_remaining: 2, reorder_point: 5000 },
    { sku: 'PROD-002', name: 'Medical Gloves (Box/100)', stock: 8400, unit: 'boxes', days_remaining: 14, reorder_point: 2000 },
    { sku: 'PROD-003', name: 'N95 Respirators', stock: 340, unit: 'units', days_remaining: 1, reorder_point: 1000 },
    { sku: 'PROD-004', name: 'IV Saline Bags (500ml)', stock: 22000, unit: 'bags', days_remaining: 30, reorder_point: 5000 },
  ];
  const { error: invErr } = await supabase.from('inventory').insert(inventoryData);
  if (invErr) console.log('Inventory error:', invErr.message);
  else console.log('✅ Inventory seeded (4 items)');

  // Seed Containers
  const containersData = [
    { id: 'X772', vessel: 'MV Straits Pioneer', port: 'Port Klang', products: ['PROD-001', 'PROD-003'], status: 'HELD', estimated_value: 485000 },
    { id: 'B441', vessel: 'MV Eastern Star', port: 'Port of Tanjung Pelepas', products: ['PROD-002'], status: 'IN_TRANSIT', estimated_value: 120000 },
  ];
  const { error: contErr } = await supabase.from('containers').insert(containersData);
  if (contErr) console.log('Containers error:', contErr.message);
  else console.log('✅ Containers seeded (2 containers)');

  // Seed Documents
  const documentsData = [
    { id: 'FDA-CERT-PROD001-2026', type: 'FDA Certificate', product: 'PROD-001', expiry: '2027-01-15', url: '/docs/fda_cert_prod001.pdf', status: 'VALID' },
    { id: 'MSDS-PROD001', type: 'Material Safety Data Sheet', product: 'PROD-001', status: 'VALID' },
  ];
  const { error: docErr } = await supabase.from('documents').insert(documentsData);
  if (docErr) console.log('Documents error:', docErr.message);
  else console.log('✅ Documents seeded (2 documents)');

  // Seed Suppliers
  const suppliersData = [
    { name: 'BioSynth Malaysia Sdn Bhd', product: 'PROD-001', lead_time: '48hrs', contact: 'procurement@biosynth.com.my', price_per_unit: 12.50 },
    { name: 'ChemTrade Asia Pacific', product: 'PROD-001', lead_time: '72hrs', contact: 'sales@chemtrade-ap.com', price_per_unit: 14.00 },
    { name: 'MedSupply Global', product: 'PROD-003', lead_time: '24hrs', contact: 'orders@medsupply.global', price_per_unit: 0.85 },
    { name: 'Asia Pacific Surgical', product: 'PROD-003', lead_time: '48hrs', contact: 'procure@apsurgical.com', price_per_unit: 0.92 },
  ];
  const { error: supErr } = await supabase.from('suppliers').insert(suppliersData);
  if (supErr) console.log('Suppliers error:', supErr.message);
  else console.log('✅ Suppliers seeded (4 suppliers)');

  console.log('\n--- Verifying data ---');
  
  const { data: inv } = await supabase.from('inventory').select('sku, name');
  console.log('Inventory:', inv);

  const { data: cont } = await supabase.from('containers').select('id, vessel');
  console.log('Containers:', cont);

  console.log('\nDone! Restart the server to see data in the app.');
}

seedAllData();