import React from 'react';
import i18n from '../i18n';

interface ErrorBoundaryState {
  hasError: boolean;
  message: string;
}

export class ErrorBoundary extends React.Component<
  { children: React.ReactNode },
  ErrorBoundaryState
> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = { hasError: false, message: '' };
  }

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return {
      hasError: true,
      message: error.message || i18n.t('errors.unexpected'),
    };
  }

  render() {
    if (this.state.hasError) {
      const isLatin = i18n.language === 'en';
      return (
        <div className="min-h-screen bg-[var(--black)] text-[var(--white)] flex items-center justify-center p-6">
          <div className="max-w-lg w-full border border-[var(--line)] p-8 bg-[var(--panel-dark)]">
            <h1
              className={`text-xl font-bold mb-3 ${
                isLatin ? 'tracking-widest uppercase' : ''
              }`}
            >
              {i18n.t('brand.name')}
            </h1>
            <p className="text-sm text-neutral-300 mb-6 break-words">
              {this.state.message}
            </p>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className={`px-5 py-2.5 border border-[var(--white)] text-xs hover:border-[var(--accent-gold)] hover:text-[var(--accent-gold)] transition-colors cursor-pointer ${
                isLatin ? 'uppercase tracking-[0.2em]' : ''
              }`}
            >
              {i18n.t('errors.reload')}
            </button>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
