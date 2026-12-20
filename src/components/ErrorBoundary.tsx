import { Component, type ErrorInfo, type ReactNode } from 'react';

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
      message: error.message || 'Ha ocurrido un error inesperado.',
    };
  }

  componentDidCatch(error: Error, info: ErrorInfo): void {
    console.error('Calma UI ErrorBoundary:', error, info);
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="flex min-h-dvh items-center justify-center bg-[#07090D] p-6 text-[#E8EEF7]">
          <div className="crystal-surface-elevated w-full max-w-md rounded-3xl p-8 text-center">
            <h1 className="text-xl font-semibold text-[#F1F5FA]">No se pudo mostrar la vista</h1>
            <p className="mt-2 text-sm text-[#9CA9BC]">
              Recarga la aplicación para recuperar tu sesión de forma segura.
            </p>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="mt-6 inline-flex min-h-[44px] items-center justify-center rounded-xl bg-[#E8EEF7] px-5 py-2.5 text-sm font-medium text-[#07090D] transition hover:bg-white"
            >
              Recargar Calma
            </button>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
