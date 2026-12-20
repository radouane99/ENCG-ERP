import { AxiosError, AxiosHeaders } from 'axios';
import { describe, expect, it } from 'vitest';
import { extractValidationErrors, getErrorMessage } from '../api';

function makeAxiosError(status?: number, data?: any, code?: string): AxiosError {
  const err = new AxiosError(
    'Request failed',
    code || 'ERR_BAD_REQUEST',
    { headers: new AxiosHeaders() },
    undefined,
    status
      ? {
          status,
          statusText: 'Error',
          headers: {},
          config: { headers: new AxiosHeaders() },
          data,
        }
      : undefined
  );
  return err;
}

describe('Global API Exception Handling (getErrorMessage & extractValidationErrors)', () => {
  it('returns the first Laravel validation field error on 422', () => {
    const err = makeAxiosError(422, {
      message: 'The given data was invalid.',
      errors: { email: ['Cette adresse e-mail est déjà utilisée.'] },
    });
    expect(getErrorMessage(err)).toBe('Cette adresse e-mail est déjà utilisée.');
    expect(extractValidationErrors(err)).toEqual({
      email: 'Cette adresse e-mail est déjà utilisée.',
    });
  });

  it('returns clean business message on 403/409/422', () => {
    const err = makeAxiosError(409, {
      message: 'Doublon détecté : cet enregistrement existe déjà.',
    });
    expect(getErrorMessage(err)).toBe('Doublon détecté : cet enregistrement existe déjà.');
  });

  it('sanitizes raw SQLSTATE / stack trace leaks and preserves error_id', () => {
    const err = makeAxiosError(500, {
      message: 'SQLSTATE[23505]: Unique violation in vendor/laravel/framework',
      error_id: 'ERR-A1B2C3D4',
    });
    const msg = getErrorMessage(err, 'Erreur interne.');
    expect(msg).not.toContain('SQLSTATE');
    expect(msg).toContain('ERR-A1B2C3D4');
  });

  it('returns clean French messages for timeout and offline network errors', () => {
    const timeoutErr = makeAxiosError(undefined, undefined, 'ECONNABORTED');
    expect(getErrorMessage(timeoutErr)).toContain('temps');

    const offlineErr = makeAxiosError(undefined, undefined, 'ERR_NETWORK');
    expect(getErrorMessage(offlineErr)).toContain('connexion');
  });
});
