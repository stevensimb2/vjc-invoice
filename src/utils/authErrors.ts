/** Maps common Supabase Auth error strings into concise Indonesian user-facing messages. */
export function mapAuthError(message: string): string {
  const normalized = message.trim().toLowerCase();
  if (!normalized) {
    return 'Terjadi kesalahan autentikasi. Silakan coba lagi.';
  }
  if (normalized.includes('invalid login credentials')) {
    return 'Email atau password salah.';
  }
  if (normalized.includes('email not confirmed')) {
    return 'Email belum dikonfirmasi. Cek kotak masuk/spam Anda atau konfirmasi user di Supabase Dashboard.';
  }
  if (normalized.includes('user already registered')) {
    return 'Email ini sudah terdaftar. Silakan masuk menggunakan akun Anda.';
  }
  if (normalized.includes('password should be at least')) {
    return 'Password minimal terdiri dari 6 karakter.';
  }
  if (
    normalized.includes('unable to validate email address') ||
    normalized.includes('invalid email')
  ) {
    return 'Format alamat email tidak valid.';
  }
  if (
    normalized.includes('email rate limit exceeded') ||
    normalized.includes('over_email_send_rate_limit') ||
    normalized.includes('too many requests')
  ) {
    return 'Terlalu banyak percobaan. Tunggu beberapa saat lalu coba lagi.';
  }
  return message;
}
