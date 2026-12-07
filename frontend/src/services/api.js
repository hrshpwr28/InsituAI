const API_BASE = '/api/v1'

export class ApiError extends Error {
  constructor(message, status, code = 'REQUEST_FAILED') {
    super(message)
    this.name = 'ApiError'
    this.status = status
    this.code = code
  }
}

async function request(path, options = {}) {
  const response = await fetch(`${API_BASE}${path}`, options)
  const payload = await response.json().catch(() => null)

  if (!response.ok || !payload?.success) {
    throw new ApiError(
      payload?.error?.message ?? 'The request could not be completed.',
      response.status,
      payload?.error?.code,
    )
  }

  console.debug('[InSitu API]', options.method ?? 'GET', path, response.status)
  return payload.data
}

export const documentApi = {
  list: (workspace) => request(workspace && workspace !== 'All' ? `/documents?workspace=${encodeURIComponent(workspace)}` : '/documents'),
  get: (documentId) => request(`/documents/${documentId}`),
  remove: (documentId) => request(`/documents/${documentId}`, { method: 'DELETE' }),
  getWorkspaces: () => request('/workspaces').catch(() => ['General']),
  extract: (documentIds, fields = [], model = null) => request('/documents/extract', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ documentIds, fields, model })
  }),
  suggestSchema: (documentIds, model = null) => request('/documents/extract/schema', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ documentIds, model })
  }),
  upload(file, workspace = 'General', onProgress) {
    if (typeof workspace === 'function') {
      onProgress = workspace
      workspace = 'General'
    }
    return new Promise((resolve, reject) => {
      const data = new FormData()
      data.append('file', file)
      const xhr = new XMLHttpRequest()
      const url = workspace ? `${API_BASE}/documents?workspace=${encodeURIComponent(workspace)}` : `${API_BASE}/documents`
      xhr.open('POST', url)
      xhr.responseType = 'json'

      xhr.upload.addEventListener('progress', (event) => {
        if (event.lengthComputable) onProgress?.(Math.round((event.loaded / event.total) * 100))
      })
      xhr.addEventListener('load', () => {
        const payload = xhr.response
        if (xhr.status >= 200 && xhr.status < 300 && payload?.success) {
          console.debug('[InSitu API] POST /documents', xhr.status)
          resolve(payload.data)
          return
        }
        reject(new ApiError(payload?.error?.message ?? 'Upload failed.', xhr.status, payload?.error?.code))
      })
      xhr.addEventListener('error', () => reject(new ApiError('Could not reach the InSitu API.', 0, 'NETWORK_ERROR')))
      xhr.send(data)
    })
  },
}

export const chatApi = {
  chat: (query, documentIds, history = [], model = null) => request('/chat', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ query, documentIds, history, model })
  }),
  chatStream: async (query, documentIds, history = [], temperature, topK, similarityThreshold, model, onChunk, onCitations) => {
    const response = await fetch(`${API_BASE}/chat/stream`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ 
        query, 
        documentIds, 
        history, 
        temperature, 
        topK, 
        similarityThreshold,
        model
      })
    })

    if (!response.ok) {
      const payload = await response.json().catch(() => null)
      throw new ApiError(payload?.error?.message ?? 'Streaming request failed.', response.status)
    }

    const reader = response.body.getReader()
    const decoder = new TextDecoder()
    let buffer = ''

    while (true) {
      const { value, done } = await reader.read()
      if (done) break

      buffer += decoder.decode(value, { stream: true })
      const lines = buffer.split('\n')
      buffer = lines.pop() ?? ''

      for (const line of lines) {
        if (!line.trim()) continue

        if (line.startsWith('data:')) {
          try {
            const data = JSON.parse(line.slice(5).trim())
            if (data.citations) {
              onCitations(data.citations)
            }
            if (data.content) {
              onChunk(data.content)
            }
          } catch (e) {
            console.error('Failed to parse SSE JSON:', line, e)
          }
        }
      }
    }
  }
}

export async function getApiHealth() {
  const response = await fetch(`${API_BASE}/health`)
  const payload = await response.json().catch(() => null)
  if (!response.ok || !payload?.success) throw new ApiError('InSitu API is unavailable.', response.status)
  return payload.data
}

export async function getModels() {
  const response = await fetch(`${API_BASE}/chat/models`)
  const payload = await response.json().catch(() => null)
  if (!response.ok || !payload?.success) throw new ApiError('Failed to fetch models.', response.status)
  return payload.data
}
