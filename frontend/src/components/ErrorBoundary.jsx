import React from 'react'

export default class ErrorBoundary extends React.Component {
  constructor(props) {
    super(props)
    this.state = { hasError: false, error: null }
  }

  static getDerivedStateFromError(error) {
    return { hasError: true, error }
  }

  componentDidCatch(error, errorInfo) {
    console.error('[InSitu ErrorBoundary] Caught render error:', error, errorInfo)
  }

  handleReload = () => {
    this.setState({ hasError: false, error: null })
    window.location.reload()
  }

  render() {
    if (this.state.hasError) {
      return (
        <div
          style={{
            minHeight: '100vh',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            padding: '24px',
            background: 'var(--bg, #09090b)',
            color: 'var(--text, #f4f4f5)'
          }}
        >
          <div
            style={{
              maxWidth: '540px',
              width: '100%',
              padding: '28px',
              borderRadius: '16px',
              background: 'var(--surface-raised, #18181b)',
              border: '1px solid var(--border, #27272a)',
              boxShadow: '0 20px 40px rgba(0,0,0,0.5)',
              textAlign: 'center'
            }}
          >
            <div style={{ fontSize: '2.5rem', marginBottom: '12px' }}>⚠️</div>
            <h2 style={{ margin: '0 0 8px', fontSize: '1.25rem', fontWeight: 600 }}>Something went wrong</h2>
            <p style={{ margin: '0 0 16px', color: 'var(--text-muted, #a1a1aa)', fontSize: '0.88rem' }}>
              An unexpected error occurred during rendering. The interface safely halted to protect your workspace state.
            </p>
            {this.state.error?.message && (
              <div
                style={{
                  padding: '10px 14px',
                  borderRadius: '8px',
                  background: 'rgba(239, 68, 68, 0.1)',
                  border: '1px solid rgba(239, 68, 68, 0.25)',
                  color: '#f87171',
                  fontSize: '0.82rem',
                  fontFamily: 'monospace',
                  marginBottom: '20px',
                  textAlign: 'left',
                  wordBreak: 'break-word'
                }}
              >
                {this.state.error.message}
              </div>
            )}
            <button
              type="button"
              onClick={this.handleReload}
              style={{
                padding: '9px 22px',
                borderRadius: '8px',
                background: 'var(--cyan, #38bdf8)',
                color: '#09090b',
                border: 'none',
                fontWeight: 600,
                fontSize: '0.88rem',
                cursor: 'pointer'
              }}
            >
              Reload Application
            </button>
          </div>
        </div>
      )
    }

    return this.props.children
  }
}
