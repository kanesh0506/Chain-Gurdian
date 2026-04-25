const store = require('../store');

function delay(ms) {
  return new Promise(resolve => setTimeout(resolve, ms));
}

async function sendNotification(channel, recipient, message) {
  await delay(500 + Math.random() * 300);
  const note = await store.addNotification(channel, recipient, message);
  console.log(`[NotificationAPI] Sent ${channel} notification to ${recipient}: ${message.slice(0, 50)}...`);
  return {
    sent: true,
    messageId: note.id,
    channel,
    recipient,
    message: message.slice(0, 100) + (message.length > 100 ? '...' : '')
  };
}

module.exports = {
  sendNotification
};