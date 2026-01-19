
// Fix: Explicitly import React and use React.Component to ensure proper inheritance and type recognition of setState, props, and state.
import React, { Component, ErrorInfo, ReactNode } from 'react';
import ReactDOM from 'react-dom/client';
import App from './App';

const rootElement = document.getElementById('root');
if (!rootElement) {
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

// Error Boundary to catch runtime errors that cause white screens
// Fix: Use React.Component specifically and declare state property to ensure the class correctly recognizes inherited members.
class ErrorBoundary extends React.Component<ErrorBoundaryProps, ErrorBoundaryState> {
  // Fix: Explicitly declare the state property to satisfy TypeScript type checking when base inheritance is not correctly inferred.
  state: ErrorBoundaryState = {
    hasError: false,
    error: null,
    errorInfo: null
  };

  // Fix: Explicitly initializing state in constructor to ensure proper type recognition of this.state and this.setState.
  constructor(props: ErrorBoundaryProps) {
    super(props);
    this.state = {
      hasError: false,
      error: null,
      errorInfo: null
    };
  }

  static getDerivedStateFromError(error: Error): Partial<ErrorBoundaryState> {
    return { hasError: true, error };
  }

  componentDidCatch(error: Error, errorInfo: ErrorInfo) {
    console.error("Uncaught error:", error, errorInfo);
    // Fix: Using this.setState which is inherited from React.Component.
    this.setState({ errorInfo });
  }

  render() {
    // Fix: Using this.state which is inherited from React.Component.
    if (this.state.hasError) {
      return (
        <div className="min-h-screen flex items-center justify-center bg-gray-50 p-6">
          <div className="bg-white p-8 rounded-xl shadow-lg border border-red-100 max-w-2xl w-full">
            <h1 className="text-2xl font-bold text-red-600 mb-4">Something went wrong</h1>
            <p className="text-gray-600 mb-4">The application encountered a critical error and could not load.</p>
            
            <div className="bg-gray-900 text-red-300 p-4 rounded-lg overflow-auto text-xs font-mono mb-6">
              <p className="font-bold mb-2">{this.state.error && this.state.error.toString()}</p>
              {this.state.errorInfo && (
                <pre>{this.state.errorInfo.componentStack}</pre>
              )}
            </div>

            <button 
              onClick={() => window.location.reload()}
              className="bg-primary-600 text-white px-6 py-2 rounded-lg font-bold hover:bg-primary-700 transition-colors"
            >
              Reload Application
            </button>
          </div>
        </div>
      );
    }

    // Fix: Using this.props which is inherited from React.Component.
    return this.props.children;
  }
}

const root = ReactDOM.createRoot(rootElement);
root.render(
  <React.StrictMode>
    <ErrorBoundary>
      <App />
    </ErrorBoundary>
  </React.StrictMode>
);
