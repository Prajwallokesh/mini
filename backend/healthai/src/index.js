import 'dotenv/config'
import express from 'express'
import cors from 'cors'
import multer from 'multer'
import pdfParse from 'pdf-parse'
import { randomUUID } from 'crypto'
import { ensureTables, pool } from './database.js'
import { generateChatCompletion, summarizeReport, resolveLanguage } from './gemini.js'

if (!process.env.DATABASE_URL) {
  throw new Error('DATABASE_URL is required')
}

const app = express()

app.use(cors({ origin: process.env.CLIENT_ORIGIN ?? 'http://localhost:3000' }))
app.use(express.json({ limit: '4mb' }))

const normalizeLanguage = value => resolveLanguage(typeof value === 'string' ? value.trim().toLowerCase() : value)

const truncateTitle = value => {
  if (!value) {
    return 'Conversation'
  }
  const trimmed = value.trim().replace(/\s+/g, ' ')
  if (trimmed.length <= 80) {
    return trimmed
  }
  return `${trimmed.slice(0, 77)}...`
}

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 10 * 1024 * 1024 },
  fileFilter: (req, file, cb) => {
    if (file.mimetype !== 'application/pdf') {
      cb(new Error('Only PDF files are supported'))
      return
    }
    cb(null, true)
  }
})

app.post('/api/chat', async (req, res) => {
  const { sessionId, messages, language } = req.body ?? {}
  if (!sessionId || !Array.isArray(messages) || messages.length === 0) {
    res.status(400).json({ error: 'Invalid request payload' })
    return
  }
  const lastMessage = messages[messages.length - 1]
  if (!lastMessage || lastMessage.role !== 'user') {
    res.status(400).json({ error: 'Expected a user message' })
    return
  }
  const selectedLanguage = normalizeLanguage(language)
  try {
    await pool.query(
      'INSERT INTO sessions (id, title, language) VALUES ($1, $2, $3) ON CONFLICT (id) DO UPDATE SET title = EXCLUDED.title, language = EXCLUDED.language',
      [sessionId, truncateTitle(lastMessage.content), selectedLanguage]
    )
    const reply = await generateChatCompletion(messages, selectedLanguage)
    await pool.query(
      'INSERT INTO messages (id, session_id, role, content, language) VALUES ($1, $2, $3, $4, $5)',
      [randomUUID(), sessionId, 'user', lastMessage.content, selectedLanguage]
    )
    await pool.query(
      'INSERT INTO messages (id, session_id, role, content, language) VALUES ($1, $2, $3, $4, $5)',
      [randomUUID(), sessionId, 'assistant', reply, selectedLanguage]
    )
    res.json({ reply, language: selectedLanguage })
  } catch (error) {
    res.status(500).json({ error: 'Unable to complete the request' })
  }
})

app.post('/api/upload', upload.single('file'), async (req, res) => {
  const { sessionId, language } = req.body ?? {}
  if (!sessionId) {
    res.status(400).json({ error: 'Missing session identifier' })
    return
  }
  if (!req.file) {
    res.status(400).json({ error: 'PDF file is required' })
    return
  }
  const selectedLanguage = normalizeLanguage(language)
  try {
    await pool.query(
      'INSERT INTO sessions (id, title, language) VALUES ($1, $2, $3) ON CONFLICT (id) DO UPDATE SET language = EXCLUDED.language',
      [sessionId, 'Lab Report', selectedLanguage]
    )
    const parsed = await pdfParse(req.file.buffer)
    const text = (parsed.text ?? '').trim()
    if (!text) {
      res.status(400).json({ error: 'The PDF could not be processed' })
      return
    }
    const limitedText = text.length > 6000 ? text.slice(0, 6000) : text
    const summary = await summarizeReport(limitedText, selectedLanguage)
    await pool.query(
      'INSERT INTO messages (id, session_id, role, content, language) VALUES ($1, $2, $3, $4, $5)',
      [randomUUID(), sessionId, 'assistant', summary, selectedLanguage]
    )
    res.json({ summary, language: selectedLanguage })
  } catch (error) {
    res.status(500).json({ error: 'Unable to summarize the document' })
  }
})

app.use((error, req, res, next) => {
  if (error.message === 'Only PDF files are supported') {
    res.status(400).json({ error: error.message })
    return
  }
  res.status(500).json({ error: 'Internal server error' })
})

const start = async () => {
  await ensureTables()
  const port = process.env.PORT ?? 4000
  app.listen(port, () => {
    process.stdout.write(`Server listening on port ${port}\n`)
  })
}

start().catch(error => {
  process.stderr.write(`${error.message}\n`)
  process.exit(1)
})
