import { getAiDestination } from '../services/config'

export default function AiDestination() {
  const destination = getAiDestination()
  if (!destination) return null

  return <p className="ai-destination">内容将发送至 {destination}</p>
}
