import axios from 'axios'

// Backend base URL, configurable per environment with VITE_API_URL
// (defaults to the local dev server).
export const API_BASE_URL = (import.meta.env.VITE_API_URL || 'http://localhost:4000').replace(/\/+$/, '')

// Session cookies are httpOnly; the browser sends them when credentials are on.
const REQUEST_CONFIG = { withCredentials: true }

export async function generateItinerary(payload) {
  const res = await axios.post(`${API_BASE_URL}/api/itinerary`, payload, REQUEST_CONFIG)
  return res.data
}

export async function saveItinerary(payload) {
  const res = await axios.post(`${API_BASE_URL}/api/itinerary/save`, payload, REQUEST_CONFIG)
  return res.data
}

export async function getItinerary(id) {
  const res = await axios.get(`${API_BASE_URL}/api/itinerary/${encodeURIComponent(id)}`, REQUEST_CONFIG)
  return res.data
}

export async function getLocalExperiences(destination) {
  const res = await axios.get(`${API_BASE_URL}/api/local-experiences`, { params: { destination }, ...REQUEST_CONFIG })
  return res.data
}

export async function signup(email, password) {
  const res = await axios.post(`${API_BASE_URL}/api/auth/signup`, { email, password }, REQUEST_CONFIG)
  return res.data.user
}

export async function login(email, password) {
  const res = await axios.post(`${API_BASE_URL}/api/auth/login`, { email, password }, REQUEST_CONFIG)
  return res.data.user
}

export async function logout() {
  await axios.post(`${API_BASE_URL}/api/auth/logout`, null, REQUEST_CONFIG)
}

export async function getCurrentUser() {
  try {
    const res = await axios.get(`${API_BASE_URL}/api/auth/me`, REQUEST_CONFIG)
    return res.data.user
  } catch (err) {
    if (err?.response?.status === 401) return null
    throw err
  }
}

// Prefer a field or API error message from the server, otherwise use fallback.
export function getApiErrorMessage(err, fallback) {
  const data = err?.response?.data
  if (data && typeof data.error === 'string' && data.error.trim()) return data.error
  if (data && data.error && typeof data.error === 'object') {
    const fields = data.error.fields
    if (fields && typeof fields === 'object') {
      const first = Object.values(fields).find((v) => typeof v === 'string' && v.trim())
      if (first) return first
    }
    if (typeof data.error.message === 'string' && data.error.message.trim()) return data.error.message
  }
  return fallback
}
