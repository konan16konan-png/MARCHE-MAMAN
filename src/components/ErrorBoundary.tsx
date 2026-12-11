import React, { Component, ReactNode } from 'react';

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
      message: error.message || 'Une erreur inattendue est survenue.',
    };
  }

  componentDidCatch(error: Error, info: React.ErrorInfo): void {
    console.error('Application ErrorBoundary:', error, info);
  }

  handleReset = (): void => {
    this.setState({ hasError: false, message: '' });
  };

  render(): ReactNode {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen bg-[#f7f8f5] flex items-center justify-center p-6">
          <div className="max-w-md w-full bg-white border border-[#e2e5dd] rounded-xl p-8 text-center shadow-sm">
            <h2 className="font-serif text-2xl font-semibold text-[#162019] mb-3">
              Interruption temporaire
            </h2>
            <p className="text-sm text-[#525c55] leading-relaxed mb-6">
              Une erreur s&apos;est produite lors de la synchronisation avec votre espace client.
              Vous pouvez recharger la page ou réessayer.
            </p>
            <div className="flex items-center justify-center gap-3">
              <button
                type="button"
                onClick={this.handleReset}
                className="px-4 py-2.5 text-sm font-medium rounded-lg bg-[#1d5b3a] text-white hover:bg-[#15462c] transition-colors whitespace-nowrap"
              >
                Réessayer
              </button>
              <button
                type="button"
                onClick={() => window.location.reload()}
                className="px-4 py-2.5 text-sm font-medium rounded-lg border border-[#d6dbd0] text-[#162019] hover:bg-[#f1f3ee] transition-colors whitespace-nowrap"
              >
                Recharger la page
              </button>
            </div>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
