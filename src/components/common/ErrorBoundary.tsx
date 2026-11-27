import React from 'react';
import { AlertTriangle, RotateCcw } from 'lucide-react';

interface State {
  hasError: boolean;
  errorMessage: string;
}

export class ErrorBoundary extends React.Component<{ children: React.ReactNode }, State> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = { hasError: false, errorMessage: '' };
  }

  static getDerivedStateFromError(error: Error): State {
    return { hasError: true, errorMessage: error.message || 'An unexpected error occurred.' };
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen bg-[#F5F3EE] flex items-center justify-center p-6">
          <div className="max-w-md w-full bg-white border border-[#E6E3DC] rounded-lg p-8 text-center">
            <div className="w-12 h-12 rounded-full bg-[#F5F3EE] border border-[#E6E3DC] flex items-center justify-center mx-auto mb-4">
              <AlertTriangle className="w-5 h-5 text-[#202020]" />
            </div>
            <h2 className="text-lg font-semibold text-[#202020] mb-2">Something went wrong</h2>
            <p className="text-sm text-[#777772] mb-6">{this.state.errorMessage}</p>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-md bg-[#252622] text-white text-sm font-medium hover:bg-[#202020] transition-colors"
            >
              <RotateCcw className="w-4 h-4" />
              Reload Studio
            </button>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
