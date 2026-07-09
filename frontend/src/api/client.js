import axios from 'axios'

/** Axios instance — all requests are prefixed with /api.
 *  Vite dev server proxies /api/* → http://localhost:8000/*
 *  In production, nginx proxies /api/ → http://backend:8000/ */
const api = axios.create({
  baseURL: '/api',
  timeout: 30_000,
})

// Attach JWT from localStorage on every request
api.interceptors.request.use((config) => {
  const token = localStorage.getItem('kestrel_token')
  if (token) config.headers.Authorization = `Bearer ${token}`
  return config
})

// On 401, clear token and redirect to login
api.interceptors.response.use(
  (res) => res,
  (err) => {
    if (err.response?.status === 401) {
      localStorage.removeItem('kestrel_token')
      window.location.href = '/login'
    }
    return Promise.reject(err)
  }
)

// ── Auth ──────────────────────────────────────────────────────────────────────
export const authApi = {
  login: (email, password) => api.post('/auth/login', { email, password }),
}

// ── Agents ────────────────────────────────────────────────────────────────────
export const agentsApi = {
  list:    ()       => api.get('/agents'),
  create:  (body)   => api.post('/agents', body),
  history: (id)     => api.get(`/agents/${id}/history`),
}

// ── Scans ─────────────────────────────────────────────────────────────────────
export const scansApi = {
  trigger:   (agentId, pluginIds = null) =>
               api.post('/scans', { agent_id: agentId, plugin_ids: pluginIds }),
  get:       (id) => api.get(`/scans/${id}`),
  findings:  (id) => api.get(`/scans/${id}/findings`),
  riskScore: (id) => api.get(`/scans/${id}/risk-score`),
}

// ── Plugins ───────────────────────────────────────────────────────────────────
export const pluginsApi = {
  list: () => api.get('/plugins'),
}

// ── Users ─────────────────────────────────────────────────────────────────────
export const usersApi = {
  list: () => api.get('/users'),
}

export default api
