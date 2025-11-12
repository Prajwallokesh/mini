import { GoogleGenerativeAI } from '@google/generative-ai'

if (!process.env.GEMINI_API_KEY) {
  throw new Error('GEMINI_API_KEY is required')
}

const client = new GoogleGenerativeAI(process.env.GEMINI_API_KEY)

const getModel = () => client.getGenerativeModel({ model: process.env.GEMINI_MODEL ?? 'gemini-1.5-flash' })

const languages = {
  en: {
    instruction: 'You are a compassionate medical AI assistant. Respond in English with clear, patient-friendly explanations while remaining clinically accurate.'
  },
  kn: {
    instruction: 'ನೀವು ಕರುಣಾಶೀಲ ವೈದ್ಯಕೀಯ AI ಸಹಾಯಕ. ದಯವಿಟ್ಟು ಕನ್ನಡದಲ್ಲಿ ಸ್ಪಷ್ಟವಾಗಿಯೂ ರೋಗಿಗೆ ಅರ್ಥವಾಗುವ ರೀತಿಯಲ್ಲೂ ವೈದ್ಯಕೀಯವಾಗಿ ಸರಿಯಾದ ಉತ್ತರಗಳನ್ನು ನೀಡಿ.'
  }
}

const mapMessagesToContents = messages => messages.map(entry => ({
  role: entry.role === 'assistant' ? 'model' : 'user',
  parts: [{ text: entry.content }]
}))

const resolveLanguage = language => (language && languages[language] ? language : 'en')

const generateChatCompletion = async (messages, language) => {
  const selectedLanguage = resolveLanguage(language)
  const model = getModel()
  const contents = [
    {
      role: 'user',
      parts: [{ text: languages[selectedLanguage].instruction }]
    },
    ...mapMessagesToContents(messages)
  ]
  const result = await model.generateContent({ contents })
  return result.response.text()
}

const summarizeReport = async (text, language) => {
  const selectedLanguage = resolveLanguage(language)
  const model = getModel()
  const result = await model.generateContent({
    contents: [
      {
        role: 'user',
        parts: [
          {
            text: `${languages[selectedLanguage].instruction} Provide a concise and patient-friendly summary of the following lab report. Highlight critical findings, normal ranges, and actionable guidance in no more than 250 words. Use bullet points when appropriate.\n\n${text}`
          }
        ]
      }
    ]
  })
  return result.response.text()
}

export { generateChatCompletion, summarizeReport, resolveLanguage }
