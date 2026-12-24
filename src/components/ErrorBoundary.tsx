import { Component, type ErrorInfo, type ReactNode } from 'react';

interface Props {
  children: ReactNode;
}

interface State {
  hasError: boolean;
  errorMessage: string;
}

export class ErrorBoundary extends Component<Props, State> {
  public state: State = {
    hasError: false,
    errorMessage: '',
  };

  public static getDerivedStateFromError(error: Error): State {
    return {
      hasError: true,
      errorMessage: error.message || 'Erro inesperado ao carregar o portal.',
    };
  }

  public componentDidCatch(error: Error, errorInfo: ErrorInfo) {
    console.error('Portal ErrorBoundary:', error, errorInfo);
  }

  public render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen bg-paper text-ink flex items-center justify-center px-6">
          <div className="max-w-lg w-full border border-rule bg-paper-surface p-8 text-center">
            <p className="text-xs font-medium tracking-widest text-crimson mb-3">
              Noticiáveis
            </p>
            <h1 className="font-editorial-display text-2xl font-bold mb-3">
              Não foi possível exibir esta seção
            </h1>
            <p className="text-sm text-ink-secondary mb-6 leading-relaxed">
              Ocorreu uma instabilidade temporária ao carregar os dados. Recarregue a página para continuar a leitura.
            </p>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="px-5 py-2.5 text-sm font-medium bg-ink text-white hover:bg-crimson transition-colors cursor-pointer whitespace-nowrap"
            >
              Recarregar página
            </button>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
