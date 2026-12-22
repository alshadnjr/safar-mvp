import axios from 'axios'

// Backend base URL, configurable per environment with VITE_API_URL
// (defaults to the local dev server).
export const API_BASE_URL = (import.meta.env.VITE_API_URL || 'http://localhost:4000').replace(/\/+$/, '')

export async function generateItinerary(payload) {
  const res = await axios.post(`${API_BASE_URL}/api/itinerary`, payload)
  return res.data
}

export async function saveItinerary(payload) {
  const res = await axios.post(`${API_BASE_URL}/api/itinerary/save`, payload)
  return res.data
}

export async function getItinerary(id) {
  const res = await axios.get(`${API_BASE_URL}/api/itinerary/${encodeURIComponent(id)}`)
  return res.data
}

export async function getLocalExperiences(destination) {
  const res = await axios.get(`${API_BASE_URL}/api/local-experiences`, { params: { destination } })
  return res.data
}

// Prefer a validation/API error message from the server, otherwise use fallback.
export function getApiErrorMessage(err, fallback) {
  const data = err?.response?.data
  if (data && typeof data.error === 'string' && data.error.trim()) return data.error
  return fallback
}
