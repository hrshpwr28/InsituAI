import { ChevronDown, FileText, Folder, Send, X, Info, ShieldCheck, AlertTriangle, Edit2, Check } from 'lucide-react'
import { useEffect, useMemo, useRef, useState } from 'react'
import { useChat } from '../contexts/ChatContext'
import { useDocuments } from '../contexts/DocumentsContext'
import styles from './ChatView.module.css'

const sampleAnswer = `The chat workspace is ready for retrieval-augmented responses. When local AI processing is connected, answers will cite exact document chunks here.`

export default function ChatView() {
  const { activeConversation, sendMessage, updateConversationTitle, hasLlmModel, isModelsLoading } = useChat()
  const { documents, workspaces } = useDocuments()
  const [draft, setDraft] = useState('')
  const [isInspectorOpen, setInspectorOpen] = useState(false)
  const [selectedWorkspace, setSelectedWorkspace] = useState('All workspaces')
  const [isWorkspaceOpen, setWorkspaceOpen] = useState(false)
  const [isScopeOpen, setScopeOpen] = useState(false)
  const [selectedScope, setSelectedScope] = useState('All documents')
  const [activeCitation, setActiveCitation] = useState(null)
  const workspaceRef = useRef(null)
  const scopeRef = useRef(null)
  const messagesEndRef = useRef(null)
  const textareaRef = useRef(null)

  const [isEditingTitle, setIsEditingTitle] = useState(false)
  const [titleDraft, setTitleDraft] = useState(activeConversation?.title || '')

  useEffect(() => {
    setTitleDraft(activeConversation?.title || '')
    setIsEditingTitle(false)
  }, [activeConversation?.id, activeConversation?.title])

  useEffect(() => {
    function handleClickOutside(event) {
      if (scopeRef.current && !scopeRef.current.contains(event.target)) {
        setScopeOpen(false)
      }
      if (workspaceRef.current && !workspaceRef.current.contains(event.target)) {
        setWorkspaceOpen(false)
      }
    }
    document.addEventListener('mousedown', handleClickOutside)
    return () => {
      document.removeEventListener('mousedown', handleClickOutside)
    }
  }, [])

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' })
  }, [activeConversation.messages])

  const scopedDocuments = useMemo(() => {
    if (selectedWorkspace === 'All workspaces') return documents
    return documents.filter((d) => (d.workspace || d.metadata?.workspace || 'General').toLowerCase() === selectedWorkspace.toLowerCase())
  }, [documents, selectedWorkspace])

  // Reset document scope when workspace changes if selected doc is not in scope
  useEffect(() => {
    if (selectedScope !== 'All documents') {
      const exists = scopedDocuments.some((d) => d.originalFilename === selectedScope)
      if (!exists) setSelectedScope('All documents')
    }
  }, [scopedDocuments, selectedScope])

  const isDisabled = isModelsLoading || !hasLlmModel

  const submit = () => {
    if (isDisabled || !draft.trim()) return
    let targetDocIds = []
    if (selectedScope === 'All documents') {
      targetDocIds = scopedDocuments.map(d => d.id)
    } else {
      targetDocIds = [scopedDocuments.find(d => d.originalFilename === selectedScope)?.id].filter(Boolean)
    }
    sendMessage(draft.trim(), targetDocIds)
    setDraft('')
  }

  const onKeyDown = (event) => {
    if (event.key === 'Enter' && !event.shiftKey) {
      event.preventDefault()
      submit()
    }
  }

  const handleCardClick = (promptText) => {
    if (isDisabled) return
    setDraft(promptText)
    setTimeout(() => {
      textareaRef.current?.focus()
    }, 50)
  }

  return (
    <div className={`${styles.chatGrid} ${isInspectorOpen ? '' : styles.collapsed}`}>
      <section className={styles.dialogue}>
        <header>
          <div>
            <p className={styles.eyebrow}>Local assistant</p>
            {isEditingTitle ? (
              <div className={styles.titleEditGroup}>
                <input
                  type="text"
                  className={styles.titleInput}
                  value={titleDraft}
                  onChange={(e) => setTitleDraft(e.target.value)}
                  onBlur={() => {
                    setIsEditingTitle(false)
                    if (titleDraft.trim()) {
                      updateConversationTitle(activeConversation.id, titleDraft.trim())
                    }
                  }}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      setIsEditingTitle(false)
                      if (titleDraft.trim()) {
                        updateConversationTitle(activeConversation.id, titleDraft.trim())
                      }
                    } else if (e.key === 'Escape') {
                      setTitleDraft(activeConversation.title)
                      setIsEditingTitle(false)
                    }
                  }}
                  autoFocus
                />
                <button
                  type="button"
                  className={styles.saveTitleBtn}
                  onMouseDown={(e) => {
                    // Prevent input blur before click finishes
                    e.preventDefault()
                    setIsEditingTitle(false)
                    if (titleDraft.trim()) {
                      updateConversationTitle(activeConversation.id, titleDraft.trim())
                    }
                  }}
                  title="Save title"
                >
                  <Check size={16} />
                </button>
              </div>
            ) : (
              <div className={styles.titleDisplayGroup} onClick={() => setIsEditingTitle(true)} title="Click to rename chat">
                <h1 className={styles.titleText}>
                  {activeConversation.title}
                </h1>
                <Edit2 size={14} className={styles.renameIcon} />
              </div>
            )}
          </div>
          <div className={styles.headerActions}>
            <div ref={workspaceRef} className={styles.scopeContainer}>
              <button className={styles.scope} onClick={() => setWorkspaceOpen(!isWorkspaceOpen)} title="Select Knowledge Workspace">
                <Folder size={13} style={{ marginRight: '4px', display: 'inline', verticalAlign: 'text-bottom' }} />
                {selectedWorkspace} <ChevronDown size={14} />
              </button>
              {isWorkspaceOpen && (
                <div className={styles.scopeDropdown}>
                  <button 
                    onClick={() => { setSelectedWorkspace('All workspaces'); setWorkspaceOpen(false) }}
                    className={selectedWorkspace === 'All workspaces' ? styles.activeScope : ''}
                  >
                    All workspaces
                  </button>
                  {workspaces.map((ws) => (
                    <button 
                      key={ws}
                      onClick={() => { setSelectedWorkspace(ws); setWorkspaceOpen(false) }}
                      className={selectedWorkspace === ws ? styles.activeScope : ''}
                    >
                      {ws}
                    </button>
                  ))}
                </div>
              )}
            </div>

            <div ref={scopeRef} className={styles.scopeContainer}>
              <button className={styles.scope} onClick={() => setScopeOpen(!isScopeOpen)} title="Select Document Scope">
                <FileText size={13} style={{ marginRight: '4px', display: 'inline', verticalAlign: 'text-bottom' }} />
                {selectedScope} <ChevronDown size={14} />
              </button>
              {isScopeOpen && (
                <div className={styles.scopeDropdown}>
                  <button 
                    onClick={() => { setSelectedScope('All documents'); setScopeOpen(false) }}
                    className={selectedScope === 'All documents' ? styles.activeScope : ''}
                  >
                    {selectedWorkspace === 'All workspaces' ? 'All documents' : `All in ${selectedWorkspace}`}
                  </button>
                  {scopedDocuments.map((doc) => (
                    <button 
                      key={doc.id}
                      onClick={() => { setSelectedScope(doc.originalFilename); setScopeOpen(false) }}
                      className={selectedScope === doc.originalFilename ? styles.activeScope : ''}
                    >
                      {doc.originalFilename}
                    </button>
                  ))}
                </div>
              )}
            </div>
            <button 
              className={`${styles.inspectorToggle} ${isInspectorOpen ? styles.toggleActive : ''}`} 
              onClick={() => setInspectorOpen(!isInspectorOpen)}
              title="Toggle Citation Inspector"
            >
              <Info size={15} /> Inspector
            </button>
          </div>
        </header>

        <div className={styles.messages}>
          {activeConversation?.messages?.length === 0 ? (
            <div className={styles.welcomeContainer}>
              <div className={styles.welcomeLogo}>
                <ShieldCheck size={28} />
                <h1>InSitu AI</h1>
              </div>
              <h2 className={styles.welcomeTitle}>What would you like to analyze today?</h2>
              <p className={styles.welcomeSubtitle}>Ask questions, summarize key highlights, or inspect citations from your local document library.</p>
            </div>
          ) : (
            <>
              <div className={styles.spacer} />
              {activeConversation?.messages?.map((message) => (
                <article key={message.id} className={`${styles.message} ${styles[message.role]}`}>
                  {message.role === 'assistant' && !message.content ? (
                    <div className={styles.loadingDots}>
                      <span></span>
                      <span></span>
                      <span></span>
                    </div>
                  ) : (
                    <p>{message.content}</p>
                  )}
                  {message.citations && message.citations.length > 0 && (
                    <div className={styles.citationList} style={{ marginTop: '8px', display: 'flex', gap: '6px' }}>
                      {message.citations.map((citation, idx) => (
                        <button
                          key={idx}
                          className={styles.citation}
                          onClick={() => {
                            setActiveCitation(citation)
                            setInspectorOpen(true)
                          }}
                          style={{ cursor: 'pointer' }}
                        >
                          [{idx + 1}]
                        </button>
                      ))}
                    </div>
                  )}
                </article>
              ))}
            </>
          )}
          <div ref={messagesEndRef} />
        </div>

        <div className={styles.composer}>
          {!isModelsLoading && !hasLlmModel && (
            <div className={styles.noModelBanner}>
              <AlertTriangle size={16} style={{ flexShrink: 0 }} />
              <span>No language models available in Ollama. Please pull or install a model (e.g. <code>ollama pull qwen2.5:3b</code>) to enable chat responses.</span>
            </div>
          )}
          <div className={styles.composerContainer} style={isDisabled ? { opacity: 0.65 } : {}}>
            <textarea
              ref={textareaRef}
              value={draft}
              onChange={(event) => setDraft(event.target.value)}
              onKeyDown={onKeyDown}
              placeholder={isModelsLoading ? "Checking models..." : hasLlmModel ? "Ask about your documents..." : "No language models available in Ollama..."}
              disabled={isDisabled}
            />
            <div className={styles.composerActions}>
              <span>{isModelsLoading ? "Checking models..." : hasLlmModel ? "Enter to send · Shift+Enter for new line" : "Chat disabled — No model available"}</span>
              <button 
                className={styles.send} 
                onClick={submit} 
                disabled={isDisabled} 
                aria-label="Send message"
                style={isDisabled ? { opacity: 0.5, cursor: 'not-allowed' } : {}}
              >
                <Send size={15} />
              </button>
            </div>
          </div>
        </div>
      </section>

      <aside className={styles.inspector}>
        <header>
          <h2>Citation Inspector</h2>
          <button onClick={() => setInspectorOpen(false)} aria-label="Close citation inspector">
            <X size={19} />
          </button>
        </header>
        <div className={styles.inspectorContent}>
          {activeCitation ? (
            <>
              <p className={styles.inspectorLabel}>Source document</p>
              <strong className={styles.source}>
                <FileText size={18} /> {
                  documents.find(d => d.id === activeCitation.document_id)?.originalFilename 
                  || activeCitation.document_id.substring(0, 8) + '...'
                }
              </strong>
              <p className={styles.inspectorLabel}>Chunk reference</p>
              <span className={styles.chunk}>Page {activeCitation.page} (Score: {
                activeCitation.combined_score 
                  ? activeCitation.combined_score.toFixed(2) 
                  : (activeCitation.score ? activeCitation.score.toFixed(2) : 'N/A')
              })</span>
              <p className={styles.inspectorLabel}>Retrieved excerpt</p>
              <blockquote>
                <p>{activeCitation.text}</p>
              </blockquote>
            </>
          ) : (
            <p style={{ opacity: 0.7, fontSize: '0.9rem' }}>Select a citation index from the chat messages to inspect the source context.</p>
          )}
        </div>
      </aside>
    </div>
  )
}
