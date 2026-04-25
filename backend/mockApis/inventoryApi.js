const store = require('../store');

function delay(ms) {
  return new Promise(resolve => setTimeout(resolve, ms));
}

async function checkInventory(sku) {
  await delay(500 + Math.random() * 300);
  const item = await store.getInventory(sku);
  if (!item) {
    return { found: false, message: `Product ${sku} not found in inventory` };
  }
  return { found: true, ...item };
}

async function freezeOrders(sku, quantity) {
  await delay(500 + Math.random() * 300);
  const item = await store.getInventory(sku);
  if (!item) {
    return { success: false, error: `Product ${sku} not found` };
  }
  const result = await store.freezeOrders(sku, quantity);
  return {
    success: true,
    message: `Orders frozen for ${quantity} units of ${sku}`,
    ...result
  };
}

module.exports = {
  checkInventory,
  freezeOrders
};