import React, { ErrorInfo, ReactNode } from 'react';

interface Props {
  children: ReactNode;
  fallback?: ReactNode;
}

interface State {
  hasError: boolean;
  error: Error | null;
}

export class ErrorBoundary extends React.Component<Props, State> {
  constructor(props: Props) {
    super(props);
    this.state = {
      hasError: false,
      error: null
    };
  }

  public static getDerivedStateFromError(error: Error): State {
    return { hasError: true, error };
  }

  public componentDidCatch(error: Error, errorInfo: ErrorInfo) {
    console.error('Uncaught error:', error, errorInfo);
  }

  public render() {
    if (this.state.hasError) {
      return this.props.fallback || (
        <div className="p-8 text-center flex flex-col items-center justify-center min-h-[200px] bg-red-50 rounded-[32px] border-2 border-red-100 m-4">
          <div className="text-4xl mb-4">⚠️</div>
          <h2 className="text-lg font-bold text-red-800 mb-2">Ops! Algo deu errado.</h2>
          <p className="text-sm text-red-600 mb-4 max-w-xs">
            {this.state.error?.message.includes('notifications') 
              ? 'A tabela de notificações ainda não foi criada no banco de dados.' 
              : 'Ocorreu um erro inesperado nesta parte do aplicativo.'}
          </p>
          <button 
            onClick={() => window.location.reload()}
            className="px-6 py-2 bg-red-600 text-white rounded-xl font-bold text-xs hover:bg-red-700 transition-all"
          >
            Recarregar Aplicativo
          </button>
        </div>
      );
    }

    return this.props.children;
  }
}
