import bcrypt from 'bcryptjs';
import supabase from '../../lib/supabase.js';
import { signAccessToken, signRefreshToken } from '../../lib/jwt.js';
import { sendJSON, handleOptions } from '../../lib/helpers.js';

export default async function handler(req, res) {
  // Handle CORS preflight
  if (req.method === 'OPTIONS') return handleOptions(res);

  // Hanya terima POST
  if (req.method !== 'POST') {
    return sendJSON(res, 405, { error: 'Method tidak diizinkan' });
  }

  const { email, password } = req.body;

  // Validasi input
  if (!email || !password) {
    return sendJSON(res, 400, { error: 'Email dan password wajib diisi' });
  }

  // Cari user berdasarkan email
  const { data: user, error } = await supabase
    .from('users')
    .select('id, email, name, password')
    .eq('email', email.toLowerCase().trim())
    .single();

  if (error || !user) {
    // Jangan bilang "email tidak ditemukan" — pakai pesan generik agar tidak mudah di-probe
    return sendJSON(res, 401, { error: 'Email atau password salah' });
  }

  // Bandingkan password dengan hash di database
  const passwordMatch = await bcrypt.compare(password, user.password);
  if (!passwordMatch) {
    return sendJSON(res, 401, { error: 'Email atau password salah' });
  }

  // Buat payload untuk token — jangan masukkan password!
  const tokenPayload = { userId: user.id, email: user.email, name: user.name };

  const accessToken  = signAccessToken(tokenPayload);
  const refreshToken = signRefreshToken({ userId: user.id });

  // Simpan refresh token ke database agar bisa di-invalidate saat logout
  await supabase.from('refresh_tokens').insert({
    user_id: user.id,
    token: refreshToken,
    expires_at: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString(), // 7 hari
  });

  return sendJSON(res, 200, {
    accessToken,
    refreshToken,
    user: { id: user.id, email: user.email, name: user.name },
  });
}
