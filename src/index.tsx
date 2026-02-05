
// Fix: Use React.Component for proper class-based inheritance and state management visibility.
import React, { Component, ErrorInfo, ReactNode } from 'react';
import ReactDOM from 'react-dom/client';
import App from './App';

const rootElement = document.getElementById('root');
if (!rootElement) {
  // Fix: Corrected typo in error message for better diagnostics
  throw new Error("Could not find root element to mount to");
}

interface ErrorBoundaryProps {
  children?: ReactNode;
}

interface ErrorBoundaryState {
  hasError: boolean;
  error: Error | null;
  errorInfo: ErrorInfo | null;
}

/**
 * Global Error Boundary to prevent application crashes from leading to a white screen.
 * This class correctly inherits from Component to ensure access to state and props.
 */
// Fix: Extending Component explicitly and declaring state to ensure the TypeScript compiler correctly identifies it.
class ErrorBoundary extends Component<ErrorBoundaryProps, ErrorBoundaryState> {
  // Fix: Explicitly declaring state to satisfy the compiler in this environment.
  public state: ErrorBoundaryState;

  constructor(props: ErrorBoundaryProps) {
    super(props);
    // Explicit state initialization for class component.
    // Fix: Accessing state inherited from React.Component
    this.state = {
      hasError: false,
      error: null,
      errorInfo: null
    };
  }

  static getDerivedStateFromError(error: Error): Partial<ErrorBoundaryState> {
    // Standard React method to update state so the next render will show the fallback UI.
    return { hasError: true, error };
  }

  componentDidCatch(error: Error, errorInfo: ErrorInfo) {
    // Log the error to console for debugging purposes.
    console.error("Critical Application Failure:", error, errorInfo);
    // Fix: Using setState inherited from React.Component
    this.setState({ errorInfo });
  }

  render() {
    // Fix: Accessing state.hasError inherited from React.Component
    if (this.state.hasError) {
      // High-fidelity fallback UI for the beta program.
      return (
        <div className="min-h-screen flex items-center justify-center bg-slate-950 p-6 font-sans">
          <div className="bg-white p-12 rounded-[3rem] shadow-2xl border border-red-100 max-w-2xl w-full text-center animate-pop">
            <div className="w-20 h-20 bg-red-50 text-red-600 rounded-3xl flex items-center justify-center text-3xl mx-auto mb-8 shadow-inner">
               <i className="fas fa-shield-virus"></i>
            </div>
            <h1 className="text-3xl font-black text-slate-900 mb-4 uppercase tracking-tight">System Interrupted</h1>
            <p className="text-slate-500 mb-8 font-medium">Grill Labs encountered an unhandled exception. Your data session has been paused to prevent corruption.</p>
            
            <div className="bg-slate-900 text-red-300 p-6 rounded-2xl overflow-auto text-[10px] font-mono mb-10 text-left border border-white/5 shadow-inner">
              <p className="font-black mb-2 uppercase text-white tracking-widest opacity-50">Stack Trace Output:</p>
              {/* Fix: Accessing state.error inherited from React.Component */}
              <p className="font-bold mb-4">{this.state.error && this.state.error.toString()}</p>
              {/* Fix: Accessing state.errorInfo inherited from React.Component */}
              {this.state.errorInfo && (
                <pre className="opacity-70 whitespace-pre-wrap">{this.state.errorInfo.componentStack}</pre>
              )}
            </div>

            <button 
              onClick={() => window.location.reload()}
              className="w-full bg-slate-950 text-white px-8 py-5 rounded-2xl font-black uppercase tracking-[0.2em] text-xs hover:bg-primary-600 transition-all shadow-xl"
            >
              Restart Network Hub
            </button>
          </div>
        </div>
      );
    }

    // Fix: Accessing props.children inherited from React.Component
    return this.props.children;
  }
}

const root = ReactDOM.createRoot(rootElement as HTMLElement);
root.render(
  <React.StrictMode>
    <ErrorBoundary>
      <App />
    </ErrorBoundary>
  </React.StrictMode>
);
