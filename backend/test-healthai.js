require('dotenv').config();
const { handleChatMessage } = require('./controllers/healthAIController');

const testHealthAI = async () => {
  try {
    console.log('Testing HealthAI with Gemini API...');
    console.log('API Key configured:', !!process.env.GEMINI_API_KEY);
    console.log('API Key value:', process.env.GEMINI_API_KEY);
    
    const result = await handleChatMessage({
      userId: 1,
      sessionId: 'test-session',
      message: 'What should I do if I have a headache?',
      language: 'en'
    });
    
    console.log('\nSuccess! AI Response:');
    console.log(result);
  } catch (error) {
    console.error('Error:', error.message);
    console.error('Full error:', error);
  }
};

testHealthAI();
