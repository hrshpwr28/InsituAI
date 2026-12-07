import { FilePlus2, RefreshCw, Folder, Plus, X, Table } from 'lucide-react'
import { useRef, useState } from 'react'
import DocumentRow from '../components/DocumentRow'
import Uploader from '../components/Uploader'
import Button from '../components/ui/Button'
import ConfirmDialog from '../components/ui/ConfirmDialog'
import ExtractionModal from '../components/ExtractionModal'
import { useDocuments } from '../contexts/DocumentsContext'
import styles from './LibraryView.module.css'

export default function LibraryView() {
  const {
    documents,
    isLoading,
    error,
    refresh,
    remove,
    workspaces,
    selectedWorkspace,
    setSelectedWorkspace,
    createWorkspace
  } = useDocuments()
  const [selectedDocument, setSelectedDocument] = useState(null)
  const [isDeleting, setIsDeleting] = useState(false)
  const [deleteError, setDeleteError] = useState(null)
  const [isCreatingWorkspace, setIsCreatingWorkspace] = useState(false)
  const [newWorkspaceName, setNewWorkspaceName] = useState('')
  const [isExtractModalOpen, setIsExtractModalOpen] = useState(false)
  const fileInputRef = useRef(null)

  const handleCreateWorkspace = (e) => {
    e.preventDefault()
    if (newWorkspaceName.trim()) {
      createWorkspace(newWorkspaceName.trim())
      setNewWorkspaceName('')
      setIsCreatingWorkspace(false)
    }
  }

  const displayedDocuments = documents.filter((doc) => {
    if (selectedWorkspace === 'All') return true
    const ws = doc.workspace || doc.metadata?.workspace || 'General'
    return ws.toLowerCase() === selectedWorkspace.toLowerCase()
  })

  const deleteSelected = async () => {
    setIsDeleting(true)
    setDeleteError(null)
    try {
      await remove(selectedDocument.id)
      setSelectedDocument(null)
    } catch (err) {
      setDeleteError(err.message || 'Failed to delete the document.')
    } finally {
      setIsDeleting(false)
    }
  }

  const cancelDelete = () => {
    setSelectedDocument(null)
    setDeleteError(null)
  }

  return (
    <div className={styles.page}>
      <div className={styles.titleRow}>
        <div>
          <p className={styles.eyebrow}>Knowledge base</p>
          <h1>Document Library</h1>
          <p>Organize internal files into sovereign workspaces with scoped retrieval.</p>
        </div>
        <div style={{ display: 'flex', gap: '10px', alignItems: 'center' }}>
          <Button
            variant="secondary"
            onClick={() => setIsExtractModalOpen(true)}
            disabled={displayedDocuments.length === 0}
            title="Batch extract structured data from these documents to CSV"
          >
            <Table size={16} style={{ marginRight: '6px' }} />
            Extract to CSV
          </Button>
          <Button onClick={() => fileInputRef.current?.click()}>
            <FilePlus2 size={18} />Upload documents
          </Button>
        </div>
      </div>

      <div style={{ marginBottom: '20px', display: 'flex', flexWrap: 'wrap', gap: '8px', alignItems: 'center' }}>
        <span style={{ fontSize: '0.85rem', color: 'var(--text-muted, #a1a1aa)', marginRight: '6px' }}>
          <Folder size={15} style={{ display: 'inline', verticalAlign: 'text-bottom', marginRight: '4px' }} />
          Workspaces:
        </span>
        <button
          key="All"
          onClick={() => setSelectedWorkspace('All')}
          style={{
            background: selectedWorkspace === 'All' ? 'var(--cyan, #38bdf8)' : 'var(--surface-raised, #27272a)',
            color: selectedWorkspace === 'All' ? '#09090b' : 'inherit',
            fontWeight: selectedWorkspace === 'All' ? '600' : 'normal',
            border: '1px solid var(--border, #3f3f46)',
            borderRadius: '9999px',
            padding: '4px 12px',
            fontSize: '0.82rem',
            cursor: 'pointer'
          }}
        >
          All ({documents.length})
        </button>
        {workspaces.map((ws) => {
          const count = documents.filter(d => (d.workspace || d.metadata?.workspace || 'General').toLowerCase() === ws.toLowerCase()).length
          const isActive = selectedWorkspace.toLowerCase() === ws.toLowerCase()
          return (
            <button
              key={ws}
              onClick={() => setSelectedWorkspace(ws)}
              style={{
                background: isActive ? 'var(--cyan, #38bdf8)' : 'var(--surface-raised, #27272a)',
                color: isActive ? '#09090b' : 'inherit',
                fontWeight: isActive ? '600' : 'normal',
                border: '1px solid var(--border, #3f3f46)',
                borderRadius: '9999px',
                padding: '4px 12px',
                fontSize: '0.82rem',
                cursor: 'pointer'
              }}
            >
              {ws} ({count})
            </button>
          )
        })}

        {isCreatingWorkspace ? (
          <form onSubmit={handleCreateWorkspace} style={{ display: 'inline-flex', gap: '4px', alignItems: 'center' }}>
            <input
              type="text"
              autoFocus
              placeholder="Workspace name..."
              value={newWorkspaceName}
              onChange={(e) => setNewWorkspaceName(e.target.value)}
              style={{
                background: 'var(--input-bg, #18181b)',
                color: 'inherit',
                border: '1px solid var(--cyan, #38bdf8)',
                borderRadius: '9999px',
                padding: '3px 10px',
                fontSize: '0.82rem',
                outline: 'none'
              }}
            />
            <button
              type="submit"
              style={{
                background: 'var(--cyan, #38bdf8)',
                color: '#09090b',
                border: 'none',
                borderRadius: '9999px',
                padding: '4px 10px',
                fontSize: '0.8rem',
                fontWeight: '600',
                cursor: 'pointer'
              }}
            >
              Add
            </button>
            <button
              type="button"
              onClick={() => { setIsCreatingWorkspace(false); setNewWorkspaceName('') }}
              style={{
                background: 'transparent',
                color: 'var(--text-muted, #a1a1aa)',
                border: 'none',
                cursor: 'pointer',
                display: 'flex',
                alignItems: 'center'
              }}
            >
              <X size={15} />
            </button>
          </form>
        ) : (
          <button
            onClick={() => setIsCreatingWorkspace(true)}
            style={{
              background: 'transparent',
              color: 'var(--cyan, #38bdf8)',
              border: '1px dashed var(--cyan, #38bdf8)',
              borderRadius: '9999px',
              padding: '3px 10px',
              fontSize: '0.8rem',
              cursor: 'pointer',
              display: 'inline-flex',
              alignItems: 'center',
              gap: '4px'
            }}
          >
            <Plus size={13} /> New Workspace
          </button>
        )}
      </div>

      <Uploader fileInputRef={fileInputRef} />

      <section className={styles.tableSection}>
        <div className={styles.tableHeader}>
          <div>
            <h2>Documents {selectedWorkspace !== 'All' ? `(${selectedWorkspace})` : ''}</h2>
            <span>{displayedDocuments.length} files in this view</span>
          </div>
          <button className={styles.refresh} onClick={refresh} disabled={isLoading}>
            <RefreshCw size={16} className={isLoading ? styles.spinning : ''} />Refresh
          </button>
        </div>
        {error ? (
          <div className={styles.notice}>
            <strong>Cannot reach the document API.</strong>
            <span>{error}</span>
            <Button variant="secondary" onClick={refresh}>Try again</Button>
          </div>
        ) : isLoading ? (
          <div className={styles.empty}>Loading local documents…</div>
        ) : displayedDocuments.length === 0 ? (
          <div className={styles.empty}>
            <FilePlus2 size={27} />
            <h3>No documents in {selectedWorkspace === 'All' ? 'library' : `"${selectedWorkspace}"`}</h3>
            <p>Upload a file above to add it to {selectedWorkspace === 'All' ? 'General' : `"${selectedWorkspace}"`}.</p>
          </div>
        ) : (
          <div className={styles.tableWrap}>
            <table>
              <thead>
                <tr>
                  <th>File name</th>
                  <th>Workspace</th>
                  <th>Format</th>
                  <th>Size</th>
                  <th>Uploaded</th>
                  <th>Status</th>
                  <th>Actions</th>
                </tr>
              </thead>
              <tbody>
                {displayedDocuments.map((document) => (
                  <DocumentRow key={document.id} document={document} onDelete={setSelectedDocument} />
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
      <ConfirmDialog document={selectedDocument} onCancel={cancelDelete} onConfirm={deleteSelected} isDeleting={isDeleting} error={deleteError} />
      <ExtractionModal
        isOpen={isExtractModalOpen}
        onClose={() => setIsExtractModalOpen(false)}
        documents={displayedDocuments}
        workspaceName={selectedWorkspace}
      />
    </div>
  )
}
