require('dotenv').config();
const { GoogleGenerativeAI } = require('@google/generative-ai');

const apiKey = process.env.GEMINI_API_KEY;

console.log('Testing Gemini API key...\n');
console.log('API Key:', apiKey ? apiKey.slice(0, 10) + '...' : 'NOT SET');

async function test() {
  try {
    const genAI = new GoogleGenerativeAI(apiKey);
    const model = genAI.getGenerativeModel({ model: 'gemini-2.0-flash' });
    
    const result = await model.generateContent({
      contents: [{ role: 'user', parts: [{ text: 'Say "OK" if you can read this.' }] }]
    });
    
    console.log('\n✅ Gemini API is working!');
    console.log('Response:', result.response.text());
  } catch (error) {
    console.log('\n❌ Gemini API Error:', error.message);
    
    if (error.message.includes('429')) {
      console.log('\n⚠️  QUOTA EXCEEDED - Free tier limit reached');
      console.log('   Get a new API key at: https://aistudio.google.com/app/apikey');
    }
  }
}

test();