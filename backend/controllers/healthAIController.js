const { GoogleGenerativeAI } = require('@google/generative-ai');
const pool = require('../config/database');

let model = null;

const getModel = () => {
  if (!model) {
    const apiKey = process.env.GEMINI_API_KEY;
    if (!apiKey) {
      throw new Error('Gemini API key not configured');
    }
    const genAI = new GoogleGenerativeAI(apiKey);
    model = genAI.getGenerativeModel({ model: process.env.GEMINI_MODEL || 'gemini-1.5-flash' });
  }
  return model;
};

const handleChatMessage = async ({
  userId,
  sessionId,
  message,
  language = 'en'
}) => {
  try {
    if (!message || typeof message !== 'string') {
      throw new Error('Invalid message');
    }

    const aiModel = getModel();

    const systemPrompt = `You are a helpful health assistant. You provide health information and guidance, but always remind users to consult healthcare professionals for medical advice. Keep responses concise and clear. Respond in ${language} language.`;

    const result = await aiModel.generateContent(`${systemPrompt}\n\nUser message: ${message}`);

    const reply = result.response.text();

    return {
      sessionId: sessionId || `session_${Date.now()}`,
      reply,
      language,
      timestamp: new Date().toISOString()
    };
  } catch (error) {
    console.error('Error in handleChatMessage:', error);
    throw error;
  }
};

module.exports = {
  handleChatMessage
};
