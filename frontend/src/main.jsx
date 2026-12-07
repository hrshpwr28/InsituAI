import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { BrowserRouter } from 'react-router-dom'
import { DocumentsProvider } from './contexts/DocumentsContext'
import { ChatProvider } from './contexts/ChatContext'
import ErrorBoundary from './components/ErrorBoundary'
import App from './App'
import './App.css'

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <ErrorBoundary>
      <BrowserRouter>
        <DocumentsProvider>
          <ChatProvider>
            <App />
          </ChatProvider>
        </DocumentsProvider>
      </BrowserRouter>
    </ErrorBoundary>
  </StrictMode>,
)

