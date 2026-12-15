/**
 * Structured Application Logger
 * -----------------------------
 * Centralizes client-side diagnostics with log-level gating.
 * In production builds, debug/info noise is suppressed while warnings and
 * errors are emitted with structured context ready for Sentry/Datadog forwarding.
 */

type LogLevel = 'debug' | 'info' | 'warn' | 'error';

interface LogEntry {
  readonly level: LogLevel;
  readonly scope: string;
  readonly message: string;
  readonly context?: Record<string, unknown>;
  readonly timestamp: string;
}

type LogTransport = (entry: LogEntry) => void;

const IS_DEV = Boolean(import.meta.env?.DEV);

const defaultTransport: LogTransport = (entry) => {
  if (!IS_DEV && (entry.level === 'debug' || entry.level === 'info')) {
    return;
  }
  const prefix = `[BharatEd:${entry.scope}]`;
  const payload = entry.context ? [prefix, entry.message, entry.context] : [prefix, entry.message];

  switch (entry.level) {
    case 'debug':
      console.debug(...payload);
      break;
    case 'info':
      console.info(...payload);
      break;
    case 'warn':
      console.warn(...payload);
      break;
    case 'error':
      console.error(...payload);
      break;
  }
};

let activeTransport: LogTransport = defaultTransport;

export function setLogTransport(transport: LogTransport): void {
  activeTransport = transport;
}

export function createLogger(scope: string) {
  const emit = (level: LogLevel, message: string, context?: Record<string, unknown>) => {
    activeTransport({
      level,
      scope,
      message,
      context,
      timestamp: new Date().toISOString(),
    });
  };

  return {
    debug: (message: string, context?: Record<string, unknown>) => emit('debug', message, context),
    info: (message: string, context?: Record<string, unknown>) => emit('info', message, context),
    warn: (message: string, context?: Record<string, unknown>) => emit('warn', message, context),
    error: (message: string, context?: Record<string, unknown>) => emit('error', message, context),
  };
}
