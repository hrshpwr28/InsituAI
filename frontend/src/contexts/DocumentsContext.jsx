import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react'
import { documentApi } from '../services/api'

const DocumentsContext = createContext(null)
const MAX_UPLOAD_BYTES = 10 * 1024 * 1024
const ALLOWED_EXTENSIONS = new Set(['pdf', 'txt', 'md', 'docx'])

function getExtension(fileName) {
  return fileName.split('.').pop()?.toLowerCase() ?? ''
}

export function DocumentsProvider({ children }) {
  const [documents, setDocuments] = useState([])
  const [uploads, setUploads] = useState([])
  const [isLoading, setIsLoading] = useState(true)
  const [error, setError] = useState(null)
  const [customWorkspaces, setCustomWorkspaces] = useState(() => {
    try {
      const stored = localStorage.getItem('insitu_workspaces')
      return stored ? JSON.parse(stored) : ['General']
    } catch {
      return ['General']
    }
  })
  const [selectedWorkspace, setSelectedWorkspace] = useState('All')

  const workspaces = useMemo(() => {
    const set = new Set(['General', ...customWorkspaces])
    documents.forEach((d) => {
      const ws = d.workspace || d.metadata?.workspace
      if (ws) set.add(ws)
    })
    return Array.from(set)
  }, [customWorkspaces, documents])

  const createWorkspace = useCallback((name) => {
    if (!name || !name.trim()) return
    const trimmed = name.trim()
    setCustomWorkspaces((prev) => {
      if (prev.includes(trimmed)) return prev
      const next = [...prev, trimmed]
      try { localStorage.setItem('insitu_workspaces', JSON.stringify(next)) } catch {}
      return next
    })
    setSelectedWorkspace(trimmed)
  }, [])

  const refresh = useCallback(async () => {
    setIsLoading(true)
    try {
      setDocuments(await documentApi.list())
      setError(null)
    } catch (requestError) {
      setError(requestError.message)
    } finally {
      setIsLoading(false)
    }
  }, [])

  useEffect(() => { refresh() }, [refresh])

  useEffect(() => {
    const hasTransientDocs = documents.some(
      (doc) => doc.status === 'UPLOADED' || doc.status === 'PROCESSING'
    )

    if (!hasTransientDocs) return

    const interval = setInterval(async () => {
      try {
        const list = await documentApi.list()
        setDocuments(list)
      } catch (err) {
        console.error('Failed to poll document status list:', err)
      }
    }, 2000)

    return () => clearInterval(interval)
  }, [documents])

  const upload = useCallback(async (file, targetWorkspace) => {
    const uploadId = crypto.randomUUID()
    const extension = getExtension(file.name)
    let validationError = null
    if (!ALLOWED_EXTENSIONS.has(extension)) validationError = 'Supported files: PDF, DOCX, Markdown, and TXT.'
    if (file.size > MAX_UPLOAD_BYTES) validationError = 'This file exceeds the 10 MB upload limit.'

    if (validationError) {
      setUploads((current) => [...current, { id: uploadId, file, progress: 0, state: 'failed', error: validationError }])
      return
    }

    const ws = (targetWorkspace && targetWorkspace !== 'All') ? targetWorkspace : (selectedWorkspace !== 'All' ? selectedWorkspace : 'General')
    setUploads((current) => [...current, { id: uploadId, file, progress: 0, state: 'uploading' }])
    try {
      const document = await documentApi.upload(file, ws, (progress) => {
        setUploads((current) => current.map((item) => item.id === uploadId ? { ...item, progress } : item))
      })
      setDocuments((current) => [document, ...current])
      setUploads((current) => current.map((item) => item.id === uploadId ? { ...item, progress: 100, state: 'complete' } : item))
      window.setTimeout(() => setUploads((current) => current.filter((item) => item.id !== uploadId)), 1400)
    } catch (requestError) {
      setUploads((current) => current.map((item) => item.id === uploadId ? { ...item, state: 'failed', error: requestError.message } : item))
    }
  }, [selectedWorkspace])

  const remove = useCallback(async (documentId) => {
    await documentApi.remove(documentId)
    setDocuments((current) => current.filter((document) => document.id !== documentId))
  }, [])

  const value = useMemo(() => ({
    documents,
    uploads,
    isLoading,
    error,
    refresh,
    upload,
    remove,
    workspaces,
    selectedWorkspace,
    setSelectedWorkspace,
    createWorkspace
  }), [documents, uploads, isLoading, error, refresh, upload, remove, workspaces, selectedWorkspace, createWorkspace])

  return <DocumentsContext.Provider value={value}>{children}</DocumentsContext.Provider>
}

export function useDocuments() {
  const context = useContext(DocumentsContext)
  if (!context) throw new Error('useDocuments must be used inside DocumentsProvider')
  return context
}
