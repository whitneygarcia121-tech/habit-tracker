// Thin client for the Flask Polly proxy (PLAN.md Decision B).
// The browser never talks to AWS and never sees AWS credentials:
// it asks Flask, and Flask calls Polly.
import { request } from './api'

// Must match VOICES in app.py (standard engine voices in us-east-2).
export const VOICES = [
  { id: 'Joanna', name: 'Joanna (US Female)' },
  { id: 'Matthew', name: 'Matthew (US Male)' },
  { id: 'Amy', name: 'Amy (British Female)' },
  { id: 'Brian', name: 'Brian (British Male)' },
]

// Returns { text, audioData } where audioData is a base64-encoded MP3.
export function speakHabits(voiceId = 'Joanna') {
  return request('/speech', { method: 'POST', body: JSON.stringify({ voiceId }) })
}
