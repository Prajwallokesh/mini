import { useEffect } from 'react'
import axios from 'axios'
import HealthAIApp from '../healthai/App'
import './HealthAIPage.css'

export default function HealthAIPage() {
  useEffect(() => {
    const previousBaseURL = axios.defaults.baseURL
    const baseURL = process.env.REACT_APP_HEALTHAI_API_URL || 'http://localhost:4000'
    axios.defaults.baseURL = baseURL
    return () => {
      axios.defaults.baseURL = previousBaseURL
    }
  }, [])

  return (
    <div className="health-ai-page">
      <div className="health-ai-page__inner">
        <HealthAIApp />
      </div>
    </div>
  )
}
