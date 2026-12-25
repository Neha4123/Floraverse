import { Component, ErrorInfo, ReactNode } from 'react';
import { FlowerLogo } from './FlowerLogo';

interface Props {
  children: ReactNode;
}

interface State {
  hasError: boolean;
  message: string;
}

export class ErrorBoundary extends Component<Props, State> {
  state: State = {
    hasError: false,
    message: '',
  };

  static getDerivedStateFromError(error: Error): State {
    return {
      hasError: true,
      message: error.message || 'An unexpected rendering issue occurred.',
    };
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    console.error('Floraverse ErrorBoundary caught error:', error, info);
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen flex items-center justify-center px-6 py-16 bg-[#faf8f4] dark:bg-[#0f1311] text-[#1a1d1b] dark:text-[#f1efe9]">
          <div className="max-w-md w-full border border-[#e4dfd6] dark:border-[#28302b] bg-white dark:bg-[#161b18] p-8 space-y-4">
            <div className="inline-flex items-center gap-2">
              <FlowerLogo size={24} />
              <span className="font-serif text-lg font-semibold tracking-tight text-[#1a1d1b] dark:text-[#f1efe9]">
                Floraverse
              </span>
            </div>
            <h1 className="font-serif text-2xl font-medium">Something interrupted the archive</h1>
            <p className="text-sm text-[#4c534f] dark:text-[#c2c8c3] leading-relaxed">
              {this.state.message}
            </p>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="px-4 py-2 text-sm font-medium bg-[#1f4e3d] text-white hover:bg-[#183d30] dark:bg-[#79b89f] dark:text-[#0f1311] dark:hover:bg-[#9bc0b0] transition-colors cursor-pointer"
            >
              Reload page
            </button>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
