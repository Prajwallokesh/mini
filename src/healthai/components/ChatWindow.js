import { useEffect, useMemo, useRef, useState } from 'react'
import PropTypes from 'prop-types'
import '../styles/chat-window.css'

const languageBadges = {
  en: {
    description: 'English response'
  },
  kn: {
    description: 'ಕನ್ನಡ ಪ್ರತಿಕ್ರಿಯೆ'
  }
}

const ChatWindow = ({
  sessionTitle,
  messages,
  onSend,
  onUpload,
  isLoading,
  isUploading,
  error,
  language,
  languageOptions,
  onLanguageChange
}) => {
  const [draft, setDraft] = useState('')
  const fileInputRef = useRef(null)
  const endRef = useRef(null)

  useEffect(() => {
    if (endRef.current) {
      endRef.current.scrollIntoView({ behavior: 'smooth' })
    }
  }, [messages, isLoading, isUploading])

  const isBusy = useMemo(() => isLoading || isUploading, [isLoading, isUploading])
  const selectedLanguageOption = useMemo(
    () => languageOptions.find(option => option.value === language) ?? languageOptions[0],
    [languageOptions, language]
  )

  const handleSubmit = event => {
    event.preventDefault()
    const value = draft.trim()
    if (!value) {
      return
    }
    onSend(value)
    setDraft('')
  }

  const handleKeyDown = event => {
    if (event.key === 'Enter' && !event.shiftKey) {
      event.preventDefault()
      if (!draft.trim()) {
        return
      }
      onSend(draft)
      setDraft('')
    }
  }

  const triggerUpload = () => {
    if (fileInputRef.current) {
      fileInputRef.current.click()
    }
  }

  const handleFileChange = event => {
    const file = event.target.files?.[0]
    if (file) {
      onUpload(file)
    }
    event.target.value = ''
  }

  const handleLanguageSelect = event => {
    onLanguageChange(event.target.value)
  }

  return (
    <section className="chat-window">
      <header className="chat-header">
        <div className="chat-heading">
          <h1 className="chat-title">HealthAI Assistant</h1>
          <p className="chat-subtitle">Your personal health copilot</p>
        </div>
        <div className="chat-actions">
          <div className="language-selector">
            <label htmlFor="language-select">Response language</label>
            <div className="language-control">
              <span className="language-value">{selectedLanguageOption.label}</span>
              <select
                id="language-select"
                value={selectedLanguageOption.value}
                onChange={handleLanguageSelect}
                disabled={isBusy}
              >
                {languageOptions.map(option => (
                  <option key={option.value} value={option.value}>
                    {option.label}
                  </option>
                ))}
              </select>
            </div>
          </div>
          <button type="button" className="upload-button" onClick={triggerUpload} disabled={isBusy}>
            Upload lab report
          </button>
        </div>
        <input
          ref={fileInputRef}
          type="file"
          accept="application/pdf"
          className="hidden-input"
          onChange={handleFileChange}
        />
      </header>
      <div className="chat-body">
        {messages.map(message => {
          const meta = languageBadges[message.language] ?? languageBadges.en
          return (
            <div key={message.id} className={`message ${message.role}`}>
              <div className="message-role">{message.role === 'assistant' ? 'Health AI' : 'You'}</div>
              <div className="message-content">{message.content}</div>
              <div className="message-footer">
                <span className="message-meta">{meta.description}</span>
                {message.metadata?.fileName && (
                  <span className="message-meta document">Summary generated from {message.metadata.fileName}</span>
                )}
              </div>
            </div>
          )
        })}
        {isBusy && (
          <div className="message assistant">
            <div className="message-role">Health AI</div>
            <div className="message-content">Thinking...</div>
          </div>
        )}
        <div ref={endRef} />
      </div>
      {error && <div className="chat-error">{error}</div>}
      <form className="chat-input" onSubmit={handleSubmit}>
        <textarea
          value={draft}
          onChange={event => setDraft(event.target.value)}
          onKeyDown={handleKeyDown}
          placeholder="Ask health questions or request assistance..."
          disabled={isBusy}
        />
        <button type="submit" disabled={isBusy || !draft.trim()}>
          Send
        </button>
      </form>
    </section>
  )
}

ChatWindow.propTypes = {
  sessionTitle: PropTypes.string.isRequired,
  messages: PropTypes.arrayOf(
    PropTypes.shape({
      id: PropTypes.string.isRequired,
      role: PropTypes.string.isRequired,
      content: PropTypes.string.isRequired,
      language: PropTypes.string,
      metadata: PropTypes.object
    })
  ).isRequired,
  onSend: PropTypes.func.isRequired,
  onUpload: PropTypes.func.isRequired,
  isLoading: PropTypes.bool.isRequired,
  isUploading: PropTypes.bool.isRequired,
  error: PropTypes.string,
  language: PropTypes.string.isRequired,
  languageOptions: PropTypes.arrayOf(
    PropTypes.shape({
      value: PropTypes.string.isRequired,
      label: PropTypes.string.isRequired
    })
  ).isRequired,
  onLanguageChange: PropTypes.func.isRequired
}

ChatWindow.defaultProps = {
  error: ''
}

export default ChatWindow
