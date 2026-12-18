import i18n from '@app/i18n';
import { Component, type ErrorInfo, type ReactNode } from 'react';
import { captureException } from '@shared/lib/sentry';

// ─────────────────────────────────────────────────────────────────────────────
// ErrorBoundary.tsx
//
// [FE-02] Global React ErrorBoundary component.
//
// Catches any runtime error thrown inside the React tree and shows
// a polished fallback UI instead of a blank crash screen.
//
// Usage:
//   <ErrorBoundary>
//     <App />
//   </ErrorBoundary>
// ─────────────────────────────────────────────────────────────────────────────

interface ErrorBoundaryProps {
  children: ReactNode;
  /** Optional custom fallback UI (replaces the default crash screen) */
  fallback?: ReactNode;
}

interface ErrorBoundaryState {
  hasError: boolean;
  error: Error | null;
  errorInfo: ErrorInfo | null;
}

export class ErrorBoundary extends Component<ErrorBoundaryProps, ErrorBoundaryState> {
  constructor(props: ErrorBoundaryProps) {
    super(props);
    this.state = { hasError: false, error: null, errorInfo: null };
  }

  static getDerivedStateFromError(error: Error): Partial<ErrorBoundaryState> {
    return { hasError: true, error };
  }

  componentDidCatch(error: Error, errorInfo: ErrorInfo): void {
    this.setState({ errorInfo });

    // Auto-recover from stale chunks, dynamic import failures, or Vite re-optimized React dep mismatch
    const errMsg = error?.message ?? '';
    const isChunkLoadFailed =
      errMsg.includes('Failed to fetch dynamically imported module') ||
      errMsg.includes('Importing a module script failed') ||
      errMsg.includes('Outdated Optimize Dep') ||
      /Cannot read properties of null \(reading 'use(Callback|State|Context|Ref|Effect|Memo)'\)/.test(errMsg);

    if (isChunkLoadFailed) {
      const storageKey = 'vite_chunk_reload_' + window.location.pathname;
      const lastReload = sessionStorage.getItem(storageKey);
      const now = Date.now();
      if (!lastReload || now - parseInt(lastReload, 10) > 10000) {
        sessionStorage.setItem(storageKey, String(now));
        window.location.reload();
        return;
      }
    }

    // Log to console in development
    if (import.meta.env.DEV) {
      console.group('[ErrorBoundary] Caught runtime error');
      console.error(error);
      console.error(errorInfo.componentStack);
      console.groupEnd();
    }

    captureException(error, { componentStack: errorInfo.componentStack ?? '' });
  }

  private handleReload = (): void => {
    window.location.href = '/';
  };

  private handleRetry = (): void => {
    if (this.state.error?.message?.includes('Failed to fetch dynamically imported module')) {
      window.location.reload();
      return;
    }
    this.setState({ hasError: false, error: null, errorInfo: null });
  };

  render(): ReactNode {
    if (!this.state.hasError) {
      return this.props.children;
    }

    // Allow custom fallback
    if (this.props.fallback) {
      return this.props.fallback;
    }

    return (
      <div
        role="alert"
        style={{
          minHeight: '100vh',
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          justifyContent: 'center',
          padding: '2rem',
          backgroundColor: '#0B1F3F',
          backgroundImage: 'var(--zellige-strapwork-navy)',
          backgroundSize: '120px 120px',
          color: '#f1f5f9',
          fontFamily: "'Inter', system-ui, sans-serif",
        }}
      >
        <div
          style={{
            maxWidth: 480,
            width: '100%',
            background: '#0E2447',
            border: '1px solid rgba(223, 166, 66, 0.28)',
            borderTop: '4px solid #C88A1B',
            borderRadius: '0.875rem',
            padding: '2rem',
            textAlign: 'center',
          }}
        >
          <p
            style={{
              fontSize: '0.7rem',
              fontWeight: 700,
              letterSpacing: '0.14em',
              textTransform: 'uppercase',
              color: '#DFA642',
              marginBottom: '0.75rem',
            }}
          >
            ENCG Fès — USMBA
          </p>

          <h1
            style={{
              fontSize: '1.5rem',
              fontWeight: 700,
              marginBottom: '0.6rem',
              color: '#f8fafc',
            }}
          >
            {i18n.t('shared_errors.crash_title', { defaultValue: "Une erreur inattendue est survenue" })}
          </h1>

          <p style={{ color: '#cbd5e1', marginBottom: '1.75rem', fontSize: '0.9rem', lineHeight: 1.6 }}>
            {i18n.t('shared_errors.crash_help', { defaultValue: "L'application a rencontré une erreur critique. Vous pouvez essayer de recharger la page ou de revenir à l'accueil." })}
          </p>

          {/* Action buttons */}
          <div style={{ display: 'flex', gap: '0.75rem', justifyContent: 'center', marginBottom: import.meta.env.DEV && this.state.error ? '1.5rem' : 0 }}>
            <button
              onClick={this.handleRetry}
              style={{
                padding: '0.6rem 1.3rem',
                borderRadius: '0.5rem',
                border: '1px solid rgba(255, 255, 255, 0.25)',
                background: 'rgba(255, 255, 255, 0.08)',
                color: '#f8fafc',
                cursor: 'pointer',
                fontSize: '0.875rem',
                fontWeight: 600,
              }}
            >
              {i18n.t('shared_errors.retry', { defaultValue: "Réessayer" })}
            </button>
            <button
              onClick={this.handleReload}
              style={{
                padding: '0.6rem 1.3rem',
                borderRadius: '0.5rem',
                border: 'none',
                background: '#C88A1B',
                color: '#0B1F3F',
                cursor: 'pointer',
                fontSize: '0.875rem',
                fontWeight: 700,
              }}
            >
              {i18n.t('shared_errors.home', { defaultValue: "Retour à l'accueil" })}
            </button>
          </div>

          {/* Technical details — only shown in dev */}
          {import.meta.env.DEV && this.state.error && (
            <details
              style={{
                width: '100%',
                textAlign: 'left',
                background: 'rgba(0,0,0,0.25)',
                border: '1px solid rgba(255,255,255,0.12)',
                borderRadius: '0.5rem',
                padding: '0.9rem',
              }}
            >
              <summary
                style={{ cursor: 'pointer', color: '#cbd5e1', fontSize: '0.8rem', marginBottom: '0.5rem' }}
              >
                {i18n.t('shared_errors.technical', { defaultValue: "Détails techniques (développement uniquement)" })}
              </summary>
              <pre
                style={{
                  fontSize: '0.75rem',
                  color: '#fca5a5',
                  overflowX: 'auto',
                  whiteSpace: 'pre-wrap',
                  wordBreak: 'break-word',
                  marginTop: '0.5rem',
                }}
              >
                {this.state.error.message}
                {'\n\n'}
                {this.state.error.stack}
              </pre>
            </details>
          )}
        </div>
      </div>
    );
  }
}

export default ErrorBoundary;
