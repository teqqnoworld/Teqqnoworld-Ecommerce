import React from 'react';
import {
  isStaleBundleOrHookMismatchError,
  shouldAttemptSingleReload,
} from '../utils/chunkRecovery';

interface AppErrorBoundaryProps {
  children: React.ReactNode;
}

interface AppErrorBoundaryState {
  hasError: boolean;
  reloading: boolean;
}

export class AppErrorBoundary extends React.Component<
  AppErrorBoundaryProps,
  AppErrorBoundaryState
> {
  state: AppErrorBoundaryState = {
    hasError: false,
    reloading: false,
  };

  static getDerivedStateFromError(): AppErrorBoundaryState {
    return { hasError: true, reloading: false };
  }

  componentDidCatch(error: Error): void {
    if (
      typeof window !== 'undefined' &&
      isStaleBundleOrHookMismatchError(error) &&
      shouldAttemptSingleReload(window.sessionStorage)
    ) {
      this.setState({ reloading: true });
      window.location.reload();
    }
  }

  private handleManualReload = (): void => {
    if (typeof window !== 'undefined') {
      window.location.reload();
    }
  };

  render(): React.ReactNode {
    if (!this.state.hasError) {
      return this.props.children;
    }

    if (this.state.reloading) {
      return (
        <div className="min-h-screen flex items-center justify-center bg-[#F4F2FA] px-4">
          <div className="max-w-md w-full rounded-2xl bg-white border border-zinc-200 p-6 text-center shadow-sm">
            <p className="text-sm font-semibold text-zinc-900">Refreshing latest version…</p>
          </div>
        </div>
      );
    }

    return (
      <div className="min-h-screen flex items-center justify-center bg-[#F4F2FA] px-4">
        <div className="max-w-md w-full rounded-2xl bg-white border border-zinc-200 p-6 text-center shadow-sm space-y-4">
          <h1 className="text-lg font-bold text-zinc-900">Something went wrong</h1>
          <p className="text-sm text-zinc-600">
            A display update interrupted this page. Reload to continue browsing TeqqnoWorld.
          </p>
          <button
            type="button"
            onClick={this.handleManualReload}
            className="inline-flex items-center justify-center rounded-xl bg-[#FF7A00] hover:bg-[#e06c00] text-white font-semibold text-sm px-5 py-2.5 transition-colors cursor-pointer"
          >
            Reload Page
          </button>
        </div>
      </div>
    );
  }
}
