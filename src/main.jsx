import { Component } from 'react';
import { createRoot } from 'react-dom/client';
import App from './App.jsx';
import './index.css';

class RootErrorBoundary extends Component {
  constructor(props) {
    super(props);
    this.state = { hasError: false, message: '' };
  }

  static getDerivedStateFromError(error) {
    return {
      hasError: true,
      message: error instanceof Error ? error.message : 'Unexpected application error.',
    };
  }

  handleReset = () => {
    try {
      localStorage.removeItem('recess_arcade_favorites');
      localStorage.removeItem('recess_arcade_settings');
    } catch {
      // Ignore storage errors
    }
    window.location.reload();
  };

  render() {
    if (this.state.hasError) {
      return (
        <div className="flex min-h-screen items-center justify-center bg-[#0F141B] p-6 text-[#F1F5F9]">
          <div className="w-full max-w-md rounded-xl border border-white/15 bg-[#171E28] p-6 text-center shadow-2xl">
            <h1 className="text-xl font-bold tracking-tight">Something went wrong</h1>
            <p className="mt-2 text-sm text-[#94A3B8]">
              {this.state.message || 'The Cove ran into an unexpected error while loading.'}
            </p>
            <button
              type="button"
              onClick={this.handleReset}
              className="mt-5 rounded-lg bg-[#F59E0B] px-4 py-2 text-sm font-semibold text-[#0F172A] hover:bg-[#FBBF24] cursor-pointer"
            >
              Reset Local Settings &amp; Reload
            </button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}

createRoot(document.getElementById('root')).render(
  <RootErrorBoundary>
    <App />
  </RootErrorBoundary>
);
