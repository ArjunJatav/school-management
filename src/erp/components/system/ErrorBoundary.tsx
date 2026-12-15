import React from 'react';
import { AlertTriangle, RefreshCw, Home } from 'lucide-react';
import { createLogger } from '../../lib/logger';
import { normalizeError } from '../../lib/errors';

const log = createLogger('ErrorBoundary');

interface ErrorBoundaryProps {
  children: React.ReactNode;
  /** Changing this key automatically clears a caught error (e.g. activeRoute). */
  resetKey?: string | number;
  scope?: string;
  onResetHome?: () => void;
}

interface ErrorBoundaryState {
  hasError: boolean;
  errorMessage: string;
  errorCode: string;
}

export class ErrorBoundary extends React.Component<ErrorBoundaryProps, ErrorBoundaryState> {
  public override state: ErrorBoundaryState = {
    hasError: false,
    errorMessage: '',
    errorCode: 'UNKNOWN_ERROR',
  };

  public static getDerivedStateFromError(error: unknown): ErrorBoundaryState {
    const normalized = normalizeError(error, 'This module encountered an unexpected rendering error.');
    return {
      hasError: true,
      errorMessage: normalized.message,
      errorCode: normalized.code,
    };
  }

  public override componentDidCatch(error: Error, info: React.ErrorInfo): void {
    log.error(`Render exception caught in ${this.props.scope ?? 'Application'}`, {
      message: error.message,
      componentStack: info.componentStack,
    });
  }

  public override componentDidUpdate(prevProps: ErrorBoundaryProps): void {
    if (this.state.hasError && prevProps.resetKey !== this.props.resetKey) {
      this.setState({ hasError: false, errorMessage: '', errorCode: 'UNKNOWN_ERROR' });
    }
  }

  private handleRetry = (): void => {
    this.setState({ hasError: false, errorMessage: '', errorCode: 'UNKNOWN_ERROR' });
  };

  public override render(): React.ReactNode {
    if (!this.state.hasError) {
      return this.props.children;
    }

    return (
      <div
        role="alert"
        className="min-h-[360px] flex items-center justify-center p-6"
      >
        <div className="max-w-md w-full bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg p-6 text-center space-y-4">
          <div className="w-11 h-11 rounded-full bg-red-50 dark:bg-red-950/50 border border-red-200 dark:border-red-900/50 flex items-center justify-center mx-auto">
            <AlertTriangle className="w-5 h-5 text-[#DC2626]" />
          </div>
          <div className="space-y-1">
            <h2 className="font-display text-base font-semibold text-slate-900 dark:text-white">
              Something went wrong in {this.props.scope ?? 'this view'}
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
              {this.state.errorMessage}
            </p>
            <p className="font-mono text-[11px] text-slate-400 pt-1">
              Code: {this.state.errorCode}
            </p>
          </div>
          <div className="flex items-center justify-center gap-2 pt-2">
            <button
              type="button"
              onClick={this.handleRetry}
              className="inline-flex items-center gap-1.5 h-9 px-3.5 rounded-md bg-[#4F46E5] hover:bg-[#4338CA] text-white text-xs font-medium cursor-pointer"
            >
              <RefreshCw className="w-3.5 h-3.5" />
              <span>Try Again</span>
            </button>
            {this.props.onResetHome && (
              <button
                type="button"
                onClick={() => {
                  this.handleRetry();
                  this.props.onResetHome?.();
                }}
                className="inline-flex items-center gap-1.5 h-9 px-3.5 rounded-md border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 hover:bg-slate-50 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-200 text-xs font-medium cursor-pointer"
              >
                <Home className="w-3.5 h-3.5" />
                <span>Back to Dashboard</span>
              </button>
            )}
          </div>
        </div>
      </div>
    );
  }
}
