import React from 'react';
import { AlertTriangle, RotateCcw } from 'lucide-react';

interface State {
  hasError: boolean;
  message: string;
}

export class ErrorBoundary extends React.Component<{ children: React.ReactNode }, State> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = { hasError: false, message: '' };
  }

  static getDerivedStateFromError(error: Error): State {
    let readable = error.message || 'An unexpected interface error occurred.';
    try {
      const parsed = JSON.parse(error.message) as { error?: string; operationType?: string; path?: string };
      if (parsed.error && parsed.operationType) {
        readable = `Database ${parsed.operationType} error on "${parsed.path || 'workspace'}": ${parsed.error}`;
      }
    } catch {
      // Plain error message
    }
    return { hasError: true, message: readable };
  }

  override componentDidCatch(error: Error) {
    console.error('ErrorBoundary caught:', error);
  }

  override render() {
    if (!this.state.hasError) {
      return this.props.children;
    }

    return (
      <div className="min-h-screen flex items-center justify-center p-6 bg-slate-50 dark:bg-[#09090B] text-slate-900 dark:text-[#F4F4F6]">
        <div className="max-w-lg w-full rounded-lg border border-slate-200 dark:border-[#222631] bg-white dark:bg-[#111318] p-6 space-y-4">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-md bg-red-500/10 text-red-500 flex items-center justify-center shrink-0">
              <AlertTriangle className="w-5 h-5" />
            </div>
            <div>
              <h1 className="text-base font-semibold">Workspace error detected</h1>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                PulseFlow AI intercepted an unexpected runtime or permission error.
              </p>
            </div>
          </div>

          <p className="text-sm text-slate-700 dark:text-slate-300 bg-slate-100 dark:bg-[#171A21] border border-slate-200 dark:border-[#222631] rounded-md p-3 font-mono text-xs break-words">
            {this.state.message}
          </p>

          <button
            type="button"
            onClick={() => {
              this.setState({ hasError: false, message: '' });
              window.location.reload();
            }}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-md text-sm font-medium bg-indigo-600 hover:bg-indigo-500 text-white transition-colors"
          >
            <RotateCcw className="w-4 h-4" />
            Reload Workspace
          </button>
        </div>
      </div>
    );
  }
}

export default ErrorBoundary;
