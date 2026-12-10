import { describe, expect, it } from 'bun:test';
import { mapAuthError } from '../authErrors';

describe('mapAuthError', () => {
  it('maps invalid login credentials to Indonesian message', () => {
    expect(mapAuthError('Invalid login credentials')).toBe('Email atau password salah.');
  });

  it('maps unconfirmed email error cleanly', () => {
    expect(mapAuthError('Email not confirmed')).toContain('Email belum dikonfirmasi');
  });

  it('maps duplicate registration error cleanly', () => {
    expect(mapAuthError('User already registered')).toContain('sudah terdaftar');
  });

  it('maps short password error cleanly', () => {
    expect(mapAuthError('Password should be at least 6 characters.')).toBe(
      'Password minimal terdiri dari 6 karakter.',
    );
  });

  it('passes through unrecognized error messages and handles empty input', () => {
    expect(mapAuthError('Network timeout')).toBe('Network timeout');
    expect(mapAuthError('   ')).toBe('Terjadi kesalahan autentikasi. Silakan coba lagi.');
  });
});
