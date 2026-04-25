const store = require('../store');

function delay(ms) {
  return new Promise(resolve => setTimeout(resolve, ms));
}

async function findAlternativeSupplier(productSku) {
  await delay(500 + Math.random() * 300);
  
  const shouldFail = Math.random() < 0.2;
  if (shouldFail) {
    return {
      success: false,
      error: '503 Service Unavailable',
      message: 'Supplier API temporarily unavailable. Please retry or try alternative sourcing.'
    };
  }
  
  const suppliers = await store.findSuppliers(productSku);
  if (!suppliers || suppliers.length === 0) {
    return { found: false, message: `No suppliers found for ${productSku}` };
  }
  
  return {
    success: true,
    found: true,
    suppliers,
    count: suppliers.length
  };
}

module.exports = {
  findAlternativeSupplier
};