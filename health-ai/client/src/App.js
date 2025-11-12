import { useCallback, useMemo, useState } from 'react'
import axios from 'axios'
import Sidebar from './components/Sidebar'
import ChatWindow from './components/ChatWindow'
import './styles/app.css'

const languageOptions = [
  { value: 'en', label: 'English' },
  { value: 'kn', label: 'ಕನ್ನಡ' }
]

const normalizeLanguage = value => (value === 'kn' ? 'kn' : 'en')

const createIdentifier = () => (crypto.randomUUID ? crypto.randomUUID() : `id-${Date.now()}-${Math.random().toString(16).slice(2)}`)

const createSession = () => ({
  id: createIdentifier(),
  title: 'New Conversation',
  messages: [],
  language: 'en'
})

const truncateTitle = value => {
  if (value.length <= 32) {
    return value
  }
  return `${value.slice(0, 32)}…`
}

const buildTimestamp = () => new Date().toISOString()

export default function App() {
  const [sessions, setSessions] = useState(() => {
    const session = createSession()
    return [session]
  })
  const [activeSessionId, setActiveSessionId] = useState(() => sessions[0]?.id ?? null)
  const [isLoading, setIsLoading] = useState(false)
  const [isUploading, setIsUploading] = useState(false)
  const [error, setError] = useState('')

  const activeSession = useMemo(() => sessions.find(session => session.id === activeSessionId) ?? sessions[0], [sessions, activeSessionId])

  const persistSessions = useCallback(updater => {
    setSessions(previous => {
      const nextState = updater(previous)
      if (!nextState.length) {
        const fresh = createSession()
        setActiveSessionId(fresh.id)
        return [fresh]
      }
      return nextState
    })
  }, [setActiveSessionId])

  const handleSelectSession = useCallback(sessionId => {
    setActiveSessionId(sessionId)
    setError('')
  }, [])

  const handleNewChat = useCallback(() => {
    const session = createSession()
    persistSessions(previous => [...previous, session])
    setActiveSessionId(session.id)
    setError('')
  }, [persistSessions, setActiveSessionId])

  const handleLanguageChange = useCallback(languageCode => {
    if (!activeSession) {
      return
    }
    const selected = normalizeLanguage(languageCode)
    persistSessions(previous => previous.map(session => {
      if (session.id !== activeSession.id) {
        return session
      }
      return { ...session, language: selected }
    }))
  }, [activeSession, persistSessions])

  const appendMessage = useCallback((sessionId, message) => {
    persistSessions(previous => previous.map(session => {
      if (session.id !== sessionId) {
        return session
      }
      const messages = [...session.messages, message]
      const title = session.title === 'New Conversation' && message.role === 'user' ? truncateTitle(message.content) : session.title
      return { ...session, messages, title }
    }))
  }, [persistSessions])

  const handleSend = useCallback(async content => {
    const trimmed = content.trim()
    if (!trimmed || !activeSession) {
      return
    }
    setError('')
    const selectedLanguage = normalizeLanguage(activeSession.language)
    const userMessage = {
      id: createIdentifier(),
      role: 'user',
      content: trimmed,
      createdAt: buildTimestamp(),
      language: selectedLanguage
    }
    appendMessage(activeSession.id, userMessage)
    const pendingMessages = [...(activeSession?.messages ?? []), userMessage]
    setIsLoading(true)
    try {
      const payload = {
        sessionId: activeSession.id,
        language: selectedLanguage,
        messages: pendingMessages.map(entry => ({ role: entry.role, content: entry.content }))
      }
      const response = await axios.post('/api/chat', payload)
      const assistantLanguage = normalizeLanguage(response.data.language ?? selectedLanguage)
      const assistantMessage = {
        id: createIdentifier(),
        role: 'assistant',
        content: response.data.reply,
        createdAt: buildTimestamp(),
        language: assistantLanguage
      }
      appendMessage(activeSession.id, assistantMessage)
    } catch (requestError) {
      setError(requestError.response?.data?.error ?? 'Unable to process your request. Try again.')
    } finally {
      setIsLoading(false)
    }
  }, [activeSession, appendMessage])

  const handleUpload = useCallback(async file => {
    if (!file || !activeSession) {
      return
    }
    setError('')
    setIsUploading(true)
    const selectedLanguage = normalizeLanguage(activeSession.language)
    try {
      const formData = new FormData()
      formData.append('sessionId', activeSession.id)
      formData.append('language', selectedLanguage)
      formData.append('file', file)
      const response = await axios.post('/api/upload', formData, {
        headers: { 'Content-Type': 'multipart/form-data' }
      })
      const assistantLanguage = normalizeLanguage(response.data.language ?? selectedLanguage)
      const assistantMessage = {
        id: createIdentifier(),
        role: 'assistant',
        content: response.data.summary,
        createdAt: buildTimestamp(),
        language: assistantLanguage,
        metadata: {
          fileName: file.name,
          type: 'summary'
        }
      }
      appendMessage(activeSession.id, assistantMessage)
    } catch (requestError) {
      setError(requestError.response?.data?.error ?? 'Unable to summarize the file. Try again.')
    } finally {
      setIsUploading(false)
    }
  }, [activeSession, appendMessage])

  const currentLanguage = normalizeLanguage(activeSession?.language)

  return (
    <div className="app-shell">
      <Sidebar
        sessions={sessions}
        activeSessionId={activeSession?.id}
        onSelectSession={handleSelectSession}
        onNewChat={handleNewChat}
      />
      <ChatWindow
        sessionTitle={activeSession?.title ?? 'Conversation'}
        messages={activeSession?.messages ?? []}
        onSend={handleSend}
        onUpload={handleUpload}
        isLoading={isLoading}
        isUploading={isUploading}
        error={error}
        language={currentLanguage}
        languageOptions={languageOptions}
        onLanguageChange={handleLanguageChange}
      />
    </div>
  )
}
