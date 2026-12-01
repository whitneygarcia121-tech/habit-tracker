// Calls to the Flask habit API (PLAN.md Decision A: the existing /habits routes).
// The base URL comes from frontend/.env: VITE_API_BASE_URL=http://localhost:8000

export const API_BASE_URL = import.meta.env.VITE_API_BASE_URL || 'http://localhost:8000'

// fetch + JSON, and turn Flask's {"error": "..."} replies into thrown errors.
export async function request(path, options = {}) {
  const response = await fetch(`${API_BASE_URL}${path}`, {
    ...options,
    headers: options.body ? { 'Content-Type': 'application/json' } : undefined,
  })

  // DELETE returns 204 No Content: there is no body to read.
  if (response.status === 204) return null

  const data = await response.json().catch(() => null)
  if (!response.ok) {
    throw new Error(data?.error || `Request failed (${response.status})`)
  }
  return data
}

export function getHabits() {
  return request('/habits')
}

export function createHabit(name) {
  return request('/habits', { method: 'POST', body: JSON.stringify({ name }) })
}

export function setHabitDone(id, done) {
  return request(`/habits/${id}`, { method: 'PATCH', body: JSON.stringify({ done }) })
}

export function deleteHabit(id) {
  return request(`/habits/${id}`, { method: 'DELETE' })
}
