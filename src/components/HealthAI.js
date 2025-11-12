import { useNavigate } from 'react-router-dom'
import './HealthAI.css'

export default function HealthAI() {
  const navigate = useNavigate()

  const handleClick = () => {
    navigate('/health-ai')
  }

  return (
    <button type="button" className="health-ai-launcher" onClick={handleClick} aria-label="Open Health AI Assistant">
      <span className="health-ai-launcher__title">Health AI</span>
      <span className="health-ai-launcher__subtitle">Assistant</span>
    </button>
  )
}
