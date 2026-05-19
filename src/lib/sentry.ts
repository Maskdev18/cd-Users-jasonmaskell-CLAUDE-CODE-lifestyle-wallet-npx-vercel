import * as Sentry from '@sentry/nextjs';

/** Capture an error with optional extra context */
export function captureError(error: unknown, context?: Record<string, unknown>) {
  if (context) {
    Sentry.withScope((scope) => {
      Object.entries(context).forEach(([key, value]) => scope.setExtra(key, value));
      Sentry.captureException(error);
    });
  } else {
    Sentry.captureException(error);
  }
  // Always log to console as fallback
  console.error('[Error]', error, context ?? '');
}

/** Log a message/event to Sentry */
export function captureMessage(message: string, level: Sentry.SeverityLevel = 'info') {
  Sentry.captureMessage(message, level);
}
