const store = require('../store');

function delay(ms) {
  return new Promise(resolve => setTimeout(resolve, ms));
}

async function getContainerDetails(containerId) {
  await delay(500 + Math.random() * 300);
  const container = await store.getContainer(containerId);
  if (!container) {
    return { found: false, message: `Container ${containerId} not found` };
  }
  const productDetails = [];
  for (const sku of container.products) {
    const item = await store.getInventory(sku);
    if (item) productDetails.push(item);
  }
  return {
    found: true,
    ...container,
    productDetails
  };
}

module.exports = {
  getContainerDetails
};