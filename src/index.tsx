import React, { Component, ErrorInfo, ReactNode } from 'react';
import ReactDOM from 'react-dom/client';
import './index.css';
import App from './App';

interface ErrorBoundaryProps {
  children?: ReactNode;
}

interface ErrorBoundaryState {
  hasError: boolean;
  error: Error | null;
}

// Fix: Declaring class with explicit named Component and state property to resolve TypeScript member existence errors
class ErrorBoundary extends Component<ErrorBoundaryProps, ErrorBoundaryState> {
  // Fix: Explicitly declare state for stricter TS environments
  public state: ErrorBoundaryState;
  // Fix: Explicitly declare props for stricter TS environments
  public props: ErrorBoundaryProps;

  constructor(props: ErrorBoundaryProps) {
    super(props);
    this.props = props;
    this.state = { hasError: false, error: null };
  }

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return { hasError: true, error };
  }

  componentDidCatch(error: Error, errorInfo: ErrorInfo) {
    console.error("Grill Labs Critical Failure:", error, errorInfo);
  }

  render() {
    if (this.state.hasError) {
      return (
        <div style={{ 
          minHeight: '100vh', 
          display: 'flex', 
          alignItems: 'center', 
          justifyContent: 'center', 
          background: '#0f172a',
          color: 'white', 
          fontFamily: 'sans-serif',
          padding: '20px'
        }}>
          <div style={{ 
            background: 'white', 
            color: '#0f172a', 
            padding: '40px', 
            borderRadius: '24px', 
            maxWidth: '500px', 
            width: '100%',
            textAlign: 'center',
            boxShadow: '0 25px 50px -12px rgba(0, 0, 0, 0.5)'
          }}>
            <h1 style={{ color: '#ea580c', margin: '0 0 10px 0' }}>System Interrupted</h1>
            <p style={{ color: '#64748b', marginBottom: '20px' }}>
              Grill Labs encountered a boot error. This usually happens due to a browser cache conflict or network instability.
            </p>
            <button 
              onClick={() => window.location.reload()}
              style={{ 
                padding: '12px 24px', 
                background: '#ea580c', 
                color: 'white', 
                border: 'none', 
                borderRadius: '12px', 
                cursor: 'pointer',
                fontWeight: 'bold',
                textTransform: 'uppercase',
                letterSpacing: '1px'
              }}
            >
              Restart Network Hub
            </button>
            <div style={{ 
              marginTop: '20px', 
              fontSize: '10px', 
              color: '#94a3b8', 
              textAlign: 'left', 
              background: '#f8fafc', 
              padding: '15px',
              borderRadius: '10px',
              overflow: 'auto',
              maxHeight: '150px'
            }}>
              <code>{this.state.error?.message}</code>
            </div>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}

// ENABLE PWA: Register Service Worker
if ('serviceWorker' in navigator) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('/sw.js').then(registration => {
      console.log('SW registered: ', registration);
    }).catch(registrationError => {
      console.log('SW registration failed: ', registrationError);
    });
  });
}

const rootElement = document.getElementById('root');
if (rootElement) {
  const root = ReactDOM.createRoot(rootElement);
  root.render(
    <React.StrictMode>
      <ErrorBoundary>
        <App />
      </ErrorBoundary>
    </React.StrictMode>
  );
} else {
  console.error("FATAL: Root element not found in DOM.");
}