import { useState } from 'react'
import { X, Table, Download, Sparkles, RefreshCw, AlertCircle, CheckCircle2, Wand2, FileSpreadsheet, Loader2 } from 'lucide-react'
import { documentApi } from '../services/api'
import Button from './ui/Button'

async function exportToCsv(columns = [], rows = [], filename = 'InSitu_Extracted_Data.csv') {
  const escapeCell = (val) => {
    if (val === null || val === undefined) return '""'
    const strVal = typeof val === 'object' ? JSON.stringify(val) : String(val)
    const s = strVal.replace(/"/g, '""')
    return `"${s}"`
  }
  const header = (columns || []).map(escapeCell).join(',')
  const body = (rows || []).map((row) => (columns || []).map((col) => escapeCell(row ? row[col] : 'N/A')).join(','))
  const csvContent = [header, ...body].join('\r\n')
  const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' })

  // Native "Save As" dialog with file picker if supported (Chrome, Edge, Opera)
  if ('showSaveFilePicker' in window) {
    try {
      const handle = await window.showSaveFilePicker({
        suggestedName: filename,
        types: [{
          description: 'CSV Document (*.csv)',
          accept: { 'text/csv': ['.csv'] }
        }]
      })
      const writable = await handle.createWritable()
      await writable.write(blob)
      await writable.close()
      return
    } catch (err) {
      if (err.name === 'AbortError') return
    }
  }

  // Fallback download anchor
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = filename
  document.body.appendChild(a)
  a.click()
  document.body.removeChild(a)
  URL.revokeObjectURL(url)
}

export default function ExtractionModal({ isOpen, onClose, documents = [], workspaceName = 'General' }) {
  const [customFields, setCustomFields] = useState('')
  const [exportFilename, setExportFilename] = useState('')
  const [isExtracting, setIsExtracting] = useState(false)
  const [isAnalyzingSchema, setIsAnalyzingSchema] = useState(false)
  const [detectedDocType, setDetectedDocType] = useState(null)
  const [results, setResults] = useState(null)
  const [error, setError] = useState(null)

  if (!isOpen) return null

  const readyDocs = documents.filter((d) => d.status === 'READY')

  const applyPreset = (presetText) => {
    setCustomFields(presetText)
    setDetectedDocType(null)
  }

  const handleAutoDetectSchema = async (e) => {
    if (e) e.preventDefault()
    if (readyDocs.length === 0) {
      setError('No indexed documents in this workspace to inspect.')
      return
    }

    setIsAnalyzingSchema(true)
    setError(null)

    try {
      const sampleDocIds = readyDocs.slice(0, 2).map((d) => d.id)
      const data = await documentApi.suggestSchema(sampleDocIds)
      if (data && data.suggested_fields && data.suggested_fields.length > 0) {
        setCustomFields(data.suggested_fields.join(', '))
        setDetectedDocType(data.document_type || 'Detected Document')
      } else {
        setError('Could not auto-determine fields. You can type them manually or leave empty.')
      }
    } catch (err) {
      setError('Failed to auto-detect schema: ' + (err.message || 'Unknown error'))
    } finally {
      setIsAnalyzingSchema(false)
    }
  }

  const handleStartExtraction = async (e) => {
    if (e) e.preventDefault()
    if (readyDocs.length === 0) {
      setError('No indexed documents ready for extraction in this workspace.')
      return
    }

    setIsExtracting(true)
    setError(null)

    const docIds = readyDocs.map((d) => d.id)
    const fieldsList = customFields
      .split(',')
      .map((f) => f.trim())
      .filter((f) => f.length > 0)

    try {
      const data = await documentApi.extract(docIds, fieldsList)
      if (data && data.status === 'error') {
        setError(data.error || 'AI extraction failed. Please ensure Ollama is running and has the model loaded.')
        setResults(null)
        return
      }
      if (data && Array.isArray(data.rows) && data.rows.length > 0) {
        const discoveredCols = Array.isArray(data.columns) && data.columns.length > 0
          ? data.columns
          : Object.keys(data.rows[0] || {})
        setResults({
          ...data,
          columns: discoveredCols,
          rows: data.rows
        })
        const cleanWs = (workspaceName || 'General').replace(/[^a-zA-Z0-9_-]/g, '_')
        const cleanType = (detectedDocType || '').replace(/[^a-zA-Z0-9_-]/g, '_')
        setExportFilename(`InSitu_${cleanWs}${cleanType ? '_' + cleanType : '_Extracted'}`)
      } else {
        setError(data?.error || 'Extraction returned no structured records. Please ensure selected files contain readable text.')
        setResults(null)
      }
    } catch (err) {
      setError(err.message || 'Failed to extract structured data from AI engine.')
      setResults(null)
    } finally {
      setIsExtracting(false)
    }
  }

  const handleDownload = async (e) => {
    if (e) e.preventDefault()
    if (!results) return
    const safeCols = Array.isArray(results.columns) ? results.columns : []
    const safeRows = Array.isArray(results.rows) ? results.rows : []
    if (safeCols.length === 0 || safeRows.length === 0) return

    let finalName = (exportFilename || '').trim()
    if (!finalName) {
      const cleanWs = (workspaceName || 'General').replace(/[^a-zA-Z0-9_-]/g, '_')
      finalName = `InSitu_${cleanWs}_Extracted`
    }
    if (!finalName.toLowerCase().endsWith('.csv')) {
      finalName += '.csv'
    }

    await exportToCsv(safeCols, safeRows, finalName)
  }

  const handleReset = (e) => {
    if (e) e.preventDefault()
    setResults(null)
    setError(null)
  }

  return (
    <div
      style={{
        position: 'fixed',
        inset: 0,
        backgroundColor: 'rgba(9, 9, 11, 0.8)',
        backdropFilter: 'blur(6px)',
        display: 'grid',
        placeItems: 'center',
        zIndex: 1000,
        padding: '20px'
      }}
      onClick={(e) => {
        if (!isExtracting) onClose()
      }}
    >
      <div
        style={{
          background: 'var(--surface, #18181b)',
          border: '1px solid var(--border, #27272a)',
          borderRadius: '16px',
          width: '100%',
          maxWidth: results ? '980px' : '640px',
          maxHeight: '90vh',
          display: 'flex',
          flexDirection: 'column',
          boxShadow: '0 25px 50px -12px rgba(0, 0, 0, 0.6)',
          overflow: 'hidden'
        }}
        onClick={(e) => e.stopPropagation()}
      >
        {/* Modal Header */}
        <div
          style={{
            padding: '20px 24px',
            borderBottom: '1px solid var(--border, #27272a)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between'
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
            <span
              style={{
                width: '38px',
                height: '38px',
                borderRadius: '10px',
                background: 'rgba(56, 189, 248, 0.12)',
                color: 'var(--cyan, #38bdf8)',
                display: 'grid',
                placeItems: 'center'
              }}
            >
              <FileSpreadsheet size={22} />
            </span>
            <div>
              <h2 style={{ margin: 0, fontSize: '1.15rem', fontWeight: 600 }}>Batch Entity Extraction & CSV Export</h2>
              <p style={{ margin: '2px 0 0', fontSize: '0.8rem', color: 'var(--text-muted, #a1a1aa)' }}>
                Target: 📁 <strong style={{ color: 'var(--text, #f4f4f5)' }}>{workspaceName}</strong> ({readyDocs.length} ready documents)
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            disabled={isExtracting}
            style={{
              background: 'transparent',
              border: 'none',
              color: 'var(--text-muted, #a1a1aa)',
              cursor: isExtracting ? 'not-allowed' : 'pointer',
              padding: '6px'
            }}
          >
            <X size={18} />
          </button>
        </div>

        {/* Modal Body */}
        <div style={{ padding: '24px', overflowY: 'auto', flex: 1 }}>
          {isExtracting ? (
            /* Dedicated Animated Processing / Progress State */
            <div
              style={{
                padding: '40px 20px',
                display: 'flex',
                flexDirection: 'column',
                alignItems: 'center',
                justifyContent: 'center',
                textAlign: 'center',
                gap: '20px'
              }}
            >
              <div
                style={{
                  width: '64px',
                  height: '64px',
                  borderRadius: '50%',
                  background: 'rgba(56, 189, 248, 0.1)',
                  display: 'grid',
                  placeItems: 'center',
                  color: 'var(--cyan, #38bdf8)'
                }}
              >
                <Loader2 size={34} style={{ animation: 'spin 1.2s linear infinite' }} />
              </div>

              <div>
                <h3 style={{ margin: '0 0 6px', fontSize: '1.2rem', fontWeight: 600 }}>
                  Extracting Structured Entities...
                </h3>
                <p style={{ margin: 0, color: 'var(--text-muted, #a1a1aa)', fontSize: '0.88rem' }}>
                  InSitu AI is analyzing {readyDocs.length} document{readyDocs.length > 1 ? 's' : ''} using local LLM inference.
                </p>
              </div>

              {/* Animated Progress Bar */}
              <div
                style={{
                  width: '100%',
                  maxWidth: '440px',
                  height: '10px',
                  background: 'var(--surface-raised, #27272a)',
                  borderRadius: '9999px',
                  overflow: 'hidden',
                  position: 'relative',
                  border: '1px solid rgba(56, 189, 248, 0.2)'
                }}
              >
                <div
                  style={{
                    height: '100%',
                    width: '100%',
                    background: 'linear-gradient(90deg, #38bdf8 0%, #818cf8 50%, #38bdf8 100%)',
                    backgroundSize: '200% 100%',
                    borderRadius: '9999px',
                    animation: 'shimmer 1.8s linear infinite'
                  }}
                />
              </div>

              <span style={{ fontSize: '0.78rem', color: 'var(--text-faint, #71717a)' }}>
                Zero cloud dependencies • 100% private local execution
              </span>
            </div>
          ) : results ? (
            /* Results View with Save CSV Button & Preview Table */
            (() => {
              const safeCols = Array.isArray(results.columns) ? results.columns : []
              const safeRows = Array.isArray(results.rows) ? results.rows : []
              return (
                <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
                  <div
                    style={{
                      padding: '16px 20px',
                      borderRadius: '12px',
                      background: 'rgba(34, 197, 94, 0.1)',
                      border: '1px solid rgba(34, 197, 94, 0.25)',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      flexWrap: 'wrap',
                      gap: '12px'
                    }}
                  >
                    <div style={{ display: 'flex', alignItems: 'center', gap: '10px', color: '#4ade80' }}>
                      <CheckCircle2 size={22} />
                      <div>
                        <strong style={{ display: 'block', fontSize: '0.95rem' }}>Extraction Completed Successfully!</strong>
                        <span style={{ fontSize: '0.8rem', color: 'var(--text-muted, #a1a1aa)' }}>
                          Generated {safeRows.length} row{safeRows.length > 1 ? 's' : ''} across {safeCols.length} columns.
                        </span>
                      </div>
                    </div>

                    <div style={{ display: 'flex', gap: '10px' }}>
                      <button
                        type="button"
                        onClick={handleReset}
                        style={{
                          padding: '8px 14px',
                          borderRadius: '8px',
                          background: 'var(--surface-raised, #27272a)',
                          color: 'var(--text, #f4f4f5)',
                          border: '1px solid var(--border, #3f3f46)',
                          fontSize: '0.85rem',
                          cursor: 'pointer',
                          display: 'inline-flex',
                          alignItems: 'center',
                          gap: '6px'
                        }}
                      >
                        <RefreshCw size={14} /> New Extract
                      </button>
                    </div>
                  </div>

                  {/* File Name & Save Action Strip */}
                  <div
                    style={{
                      padding: '12px 18px',
                      borderRadius: '10px',
                      background: 'var(--surface-raised, #1f1f23)',
                      border: '1px solid var(--border, #333338)',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      flexWrap: 'wrap',
                      gap: '12px'
                    }}
                  >
                    <div style={{ display: 'flex', alignItems: 'center', gap: '10px', flex: 1, minWidth: '280px' }}>
                      <label style={{ fontSize: '0.85rem', color: 'var(--text-muted, #a1a1aa)', fontWeight: 500, whiteSpace: 'nowrap' }}>
                        File Name:
                      </label>
                      <div
                        style={{
                          display: 'inline-flex',
                          alignItems: 'center',
                          flex: 1,
                          maxWidth: '420px',
                          background: 'var(--input-bg, #09090b)',
                          border: '1px solid var(--cyan, #38bdf8)',
                          borderRadius: '8px',
                          padding: '0 10px',
                          boxShadow: '0 0 10px rgba(56, 189, 248, 0.15)'
                        }}
                      >
                        <input
                          type="text"
                          value={exportFilename}
                          onChange={(e) => setExportFilename(e.target.value)}
                          placeholder="e.g. Student_Undertakings_Batch"
                          style={{
                            width: '100%',
                            background: 'transparent',
                            border: 'none',
                            color: 'var(--text, #f4f4f5)',
                            fontSize: '0.88rem',
                            fontWeight: 500,
                            padding: '8px 0',
                            outline: 'none'
                          }}
                        />
                        <span style={{ fontSize: '0.82rem', color: 'var(--text-muted, #a1a1aa)', paddingLeft: '4px' }}>
                          .csv
                        </span>
                      </div>
                    </div>

                    <button
                      type="button"
                      onClick={handleDownload}
                      style={{
                        padding: '9px 22px',
                        borderRadius: '8px',
                        background: 'var(--cyan, #38bdf8)',
                        color: '#09090b',
                        border: 'none',
                        fontSize: '0.9rem',
                        fontWeight: 600,
                        cursor: 'pointer',
                        display: 'inline-flex',
                        alignItems: 'center',
                        gap: '8px',
                        boxShadow: '0 4px 14px rgba(56, 189, 248, 0.35)'
                      }}
                      title="Save CSV file with chosen name"
                    >
                      <Download size={16} /> 💾 Save CSV File
                    </button>
                  </div>

                  {/* Table Preview */}
                  <div
                    style={{
                      overflowX: 'auto',
                      border: '1px solid var(--border, #27272a)',
                      borderRadius: '10px',
                      maxHeight: '420px',
                      background: 'var(--surface-raised, #18181b)'
                    }}
                  >
                    <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '0.85rem' }}>
                      <thead>
                        <tr style={{ background: 'var(--surface-raised, #27272a)', position: 'sticky', top: 0, zIndex: 1 }}>
                          {safeCols.map((col, cIdx) => (
                            <th
                              key={`${col}-${cIdx}`}
                              style={{
                                padding: '12px 16px',
                                textAlign: 'left',
                                borderBottom: '1px solid var(--border, #3f3f46)',
                                color: 'var(--cyan, #38bdf8)',
                                fontWeight: 600,
                                whiteSpace: 'nowrap'
                              }}
                            >
                              {String(col)}
                            </th>
                          ))}
                        </tr>
                      </thead>
                      <tbody>
                        {safeRows.map((row, rIdx) => (
                          <tr
                            key={rIdx}
                            style={{
                              borderBottom: '1px solid var(--border, #27272a)',
                              transition: 'background 0.15s ease'
                            }}
                          >
                            {safeCols.map((col, cIdx) => {
                              const cellVal = row && typeof row === 'object' ? row[col] : null
                              const displayVal = cellVal === null || cellVal === undefined
                                ? 'N/A'
                                : typeof cellVal === 'object'
                                  ? JSON.stringify(cellVal)
                                  : String(cellVal)
                              return (
                                <td
                                  key={`${col}-${cIdx}`}
                                  style={{
                                    padding: '12px 16px',
                                    whiteSpace: 'nowrap',
                                    maxWidth: '260px',
                                    overflow: 'hidden',
                                    textOverflow: 'ellipsis'
                                  }}
                                  title={displayVal}
                                >
                                  {displayVal}
                                </td>
                              )
                            })}
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              )
            })()
          ) : (
            /* Setup & Fields Input Form */
            <div style={{ display: 'flex', flexDirection: 'column', gap: '20px' }}>
              <div>
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '8px', flexWrap: 'wrap', gap: '8px' }}>
                  <label style={{ fontSize: '0.88rem', fontWeight: 500 }}>
                    Columns to Extract (Comma-separated)
                  </label>
                  <button
                    type="button"
                    onClick={handleAutoDetectSchema}
                    disabled={isAnalyzingSchema || readyDocs.length === 0}
                    style={{
                      background: 'rgba(56, 189, 248, 0.12)',
                      border: '1px solid var(--cyan, #38bdf8)',
                      borderRadius: '6px',
                      color: 'var(--cyan, #38bdf8)',
                      fontSize: '0.8rem',
                      fontWeight: 600,
                      padding: '5px 12px',
                      cursor: 'pointer',
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: '6px'
                    }}
                    title="Let AI inspect files in this workspace and suggest appropriate columns"
                  >
                    <Wand2 size={13} style={isAnalyzingSchema ? { animation: 'spin 1s linear infinite' } : {}} />
                    {isAnalyzingSchema ? 'Analyzing Files…' : '🪄 Auto-Detect Schema from Files'}
                  </button>
                </div>

                {detectedDocType && (
                  <div style={{ marginBottom: '10px' }}>
                    <span style={{ fontSize: '0.78rem', padding: '4px 10px', background: 'rgba(34, 197, 94, 0.15)', color: '#4ade80', borderRadius: '6px', border: '1px solid rgba(34, 197, 94, 0.3)' }}>
                      Detected Document Type: <strong>{detectedDocType}</strong>
                    </span>
                  </div>
                )}

                <input
                  type="text"
                  placeholder="e.g., Student Name, Parent Name, University, Reference Number, Date"
                  value={customFields}
                  onChange={(e) => setCustomFields(e.target.value)}
                  style={{
                    width: '100%',
                    padding: '11px 14px',
                    borderRadius: '8px',
                    border: '1px solid var(--border, #3f3f46)',
                    background: 'var(--input-bg, #09090b)',
                    color: 'inherit',
                    fontSize: '0.88rem',
                    outline: 'none',
                    boxSizing: 'border-box'
                  }}
                />
                <small style={{ display: 'block', marginTop: '6px', color: 'var(--text-muted, #a1a1aa)', fontSize: '0.78rem' }}>
                  Click <strong>🪄 Auto-Detect Schema</strong> to inspect the files, pick a preset below, or leave empty for AI auto-discovery.
                </small>
              </div>

              {/* Quick Presets */}
              <div>
                <span style={{ fontSize: '0.75rem', color: 'var(--text-faint, #71717a)', textTransform: 'uppercase', letterSpacing: '0.04em' }}>
                  Or Choose a Preset:
                </span>
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: '8px', marginTop: '8px' }}>
                  <button
                    type="button"
                    onClick={() => applyPreset('Student Name, Parent Name, University, Reference Number, Date, Status')}
                    style={{
                      padding: '6px 12px',
                      background: 'var(--surface-raised, #27272a)',
                      border: '1px solid var(--border, #3f3f46)',
                      borderRadius: '6px',
                      color: 'var(--cyan, #38bdf8)',
                      fontSize: '0.8rem',
                      cursor: 'pointer'
                    }}
                  >
                    🎓 Student Undertaking
                  </button>
                  <button
                    type="button"
                    onClick={() => applyPreset('Receipt Number, Student Name, Amount Paid, Payment Mode, Date')}
                    style={{
                      padding: '6px 12px',
                      background: 'var(--surface-raised, #27272a)',
                      border: '1px solid var(--border, #3f3f46)',
                      borderRadius: '6px',
                      color: 'var(--cyan, #38bdf8)',
                      fontSize: '0.8rem',
                      cursor: 'pointer'
                    }}
                  >
                    🧾 Fee Receipts
                  </button>
                  <button
                    type="button"
                    onClick={() => applyPreset('Roll Number, Student Name, Semester, SGPA, Result Status')}
                    style={{
                      padding: '6px 12px',
                      background: 'var(--surface-raised, #27272a)',
                      border: '1px solid var(--border, #3f3f46)',
                      borderRadius: '6px',
                      color: 'var(--cyan, #38bdf8)',
                      fontSize: '0.8rem',
                      cursor: 'pointer'
                    }}
                  >
                    📊 Exam Results
                  </button>
                  <button
                    type="button"
                    onClick={() => applyPreset('Parties, Effective Date, Expiry Date, Jurisdiction, Governing Law')}
                    style={{
                      padding: '6px 12px',
                      background: 'var(--surface-raised, #27272a)',
                      border: '1px solid var(--border, #3f3f46)',
                      borderRadius: '6px',
                      color: 'var(--cyan, #38bdf8)',
                      fontSize: '0.8rem',
                      cursor: 'pointer'
                    }}
                  >
                    ⚖️ Legal Contracts
                  </button>
                  <button
                    type="button"
                    onClick={() => applyPreset('')}
                    style={{
                      padding: '6px 12px',
                      background: 'var(--surface-raised, #27272a)',
                      border: '1px solid var(--border, #3f3f46)',
                      borderRadius: '6px',
                      color: 'var(--text-muted, #a1a1aa)',
                      fontSize: '0.8rem',
                      cursor: 'pointer'
                    }}
                  >
                    ✨ Auto-Detect
                  </button>
                </div>
              </div>

              {error && (
                <div
                  style={{
                    padding: '12px 16px',
                    borderRadius: '8px',
                    background: 'rgba(239, 68, 68, 0.1)',
                    border: '1px solid rgba(239, 68, 68, 0.25)',
                    color: '#f87171',
                    fontSize: '0.85rem',
                    display: 'flex',
                    alignItems: 'center',
                    gap: '8px'
                  }}
                >
                  <AlertCircle size={16} />
                  <span>{error}</span>
                </div>
              )}
            </div>
          )}
        </div>

        {/* Modal Footer */}
        {!results && !isExtracting && (
          <div
            style={{
              padding: '16px 24px',
              borderTop: '1px solid var(--border, #27272a)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'flex-end',
              gap: '12px'
            }}
          >
            <button
              type="button"
              onClick={onClose}
              style={{
                padding: '9px 16px',
                borderRadius: '8px',
                background: 'transparent',
                color: 'var(--text-muted, #a1a1aa)',
                border: '1px solid var(--border, #3f3f46)',
                fontSize: '0.85rem',
                cursor: 'pointer'
              }}
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={handleStartExtraction}
              disabled={readyDocs.length === 0}
              style={{
                padding: '9px 20px',
                borderRadius: '8px',
                background: readyDocs.length === 0 ? 'var(--surface-raised, #27272a)' : 'var(--cyan, #38bdf8)',
                color: readyDocs.length === 0 ? 'var(--text-faint, #71717a)' : '#09090b',
                border: 'none',
                fontWeight: 600,
                fontSize: '0.88rem',
                cursor: readyDocs.length === 0 ? 'not-allowed' : 'pointer',
                display: 'inline-flex',
                alignItems: 'center',
                gap: '8px',
                boxShadow: readyDocs.length === 0 ? 'none' : '0 4px 12px rgba(56, 189, 248, 0.25)'
              }}
            >
              <Sparkles size={16} />
              Start Extraction ({readyDocs.length} file{readyDocs.length > 1 ? 's' : ''})
            </button>
          </div>
        )}
      </div>
    </div>
  )
}
