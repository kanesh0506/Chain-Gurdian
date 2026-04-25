const store = require('../store');

function delay(ms) {
  return new Promise(resolve => setTimeout(resolve, ms));
}

async function searchDocument(type, productSku) {
  await delay(500 + Math.random() * 300);
  const doc = await store.searchDocument(type, productSku);
  if (!doc) {
    return { found: false, message: `No ${type || 'document'} found for ${productSku || 'any product'}` };
  }
  return { found: true, ...doc };
}

module.exports = {
  searchDocument
};