import PropTypes from 'prop-types'
import '../styles/sidebar.css'

const languageLabels = {
  en: 'English',
  kn: 'ಕನ್ನಡ'
}

const Sidebar = ({ sessions, activeSessionId, onSelectSession, onNewChat }) => {
  const handleSelect = sessionId => {
    if (sessionId === activeSessionId) {
      return
    }
    onSelectSession(sessionId)
  }

  return (
    <aside className="sidebar">
      <div className="sidebar-header">
        <div className="sidebar-brand">
          <span className="sidebar-pill">Health+</span>
          <h1 className="sidebar-title">Health AI Assistant</h1>
          <p className="sidebar-subtitle">Personal health guidance, always on</p>
        </div>
        <button type="button" className="sidebar-button" onClick={onNewChat}>
          Start new chat
        </button>
      </div>
      <div className="sidebar-list">
        {sessions.map(session => {
          const label = languageLabels[session.language] ?? languageLabels.en
          const messageCount = session.messages?.length ?? 0
          return (
            <button
              key={session.id}
              type="button"
              className={`sidebar-item${session.id === activeSessionId ? ' active' : ''}`}
              onClick={() => handleSelect(session.id)}
            >
              <div className="item-header">
                <span className="item-title">{session.title}</span>
                <span className="language-pill">{label}</span>
              </div>
              <div className="item-footer">
                <span className="item-subtitle">{messageCount} {messageCount === 1 ? 'message' : 'messages'}</span>
              </div>
            </button>
          )
        })}
      </div>
    </aside>
  )
}

Sidebar.propTypes = {
  sessions: PropTypes.arrayOf(
    PropTypes.shape({
      id: PropTypes.string.isRequired,
      title: PropTypes.string.isRequired,
      messages: PropTypes.array,
      language: PropTypes.string
    })
  ).isRequired,
  activeSessionId: PropTypes.string,
  onSelectSession: PropTypes.func.isRequired,
  onNewChat: PropTypes.func.isRequired
}

Sidebar.defaultProps = {
  activeSessionId: undefined
}

export default Sidebar
