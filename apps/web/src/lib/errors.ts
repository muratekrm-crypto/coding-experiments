import { toast } from 'sonner';
import { ApiError } from './api/client';
import type { MessageKey } from './i18n';

type T = (key: MessageKey, params?: Record<string, string | number>) => string;

/** User-facing message for an error, translated where we know the code. */
export function errorMessage(err: unknown, t: T): string {
  if (err instanceof ApiError) {
    switch (err.code) {
      case 'NETWORK':
        return t('common.networkError');
      case 'RATE_LIMITED':
        return t('common.rateLimited', { seconds: err.retryAfterSeconds ?? 60 });
      case 'FORBIDDEN':
      case 'CSRF_FAILED':
        return t('common.forbidden');
      case 'NOT_FOUND':
        return t('common.notFoundDescription');
      case 'VERSION_CONFLICT':
        return t('common.conflict');
      case 'INVALID_CREDENTIALS':
        return t('auth.invalidCredentials');
      default:
        // Server messages for validation/conflicts are written for end users.
        return err.status >= 500
          ? t('common.unknownError')
          : err.message || t('common.unknownError');
    }
  }
  return t('common.unknownError');
}

export function toastError(err: unknown, t: T): void {
  toast.error(errorMessage(err, t));
}
