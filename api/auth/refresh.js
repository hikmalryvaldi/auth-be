import supabase from '../../lib/supabase.js';
import { verifyRefreshToken, signAccessToken } from '../../lib/jwt.js';
import { sendJSON, handleOptions } from '../../lib/helpers.js';

export default async function handler(req, res) {
  if (req.method === 'OPTIONS') return handleOptions(res);
  if (req.method !== 'POST') {
    return sendJSON(res, 405, { error: 'Method tidak diizinkan' });
  }

  const { refreshToken } = req.body;

  if (!refreshToken) {
    return sendJSON(res, 400, { error: 'Refresh token tidak ditemukan' });
  }

  // Verifikasi signature refresh token
  const payload = verifyRefreshToken(refreshToken);
  if (!payload) {
    return sendJSON(res, 401, { error: 'Refresh token tidak valid atau expired' });
  }

  // Cek apakah refresh token masih ada di database (belum di-logout)
  const { data: storedToken } = await supabase
    .from('refresh_tokens')
    .select('id, user_id, expires_at')
    .eq('token', refreshToken)
    .single();

  if (!storedToken) {
    // Token tidak ada di DB — berarti sudah di-logout atau dipakai orang lain
    return sendJSON(res, 401, { error: 'Refresh token sudah tidak berlaku' });
  }

  // Cek apakah token sudah melewati expires_at di DB
  if (new Date(storedToken.expires_at) < new Date()) {
    // Hapus token yang expired dari DB
    await supabase.from('refresh_tokens').delete().eq('id', storedToken.id);
    return sendJSON(res, 401, { error: 'Refresh token sudah expired' });
  }

  // Ambil data user untuk isi payload access token baru
  const { data: user } = await supabase
    .from('users')
    .select('id, email, name')
    .eq('id', storedToken.user_id)
    .single();

  if (!user) {
    return sendJSON(res, 401, { error: 'User tidak ditemukan' });
  }

  // Buat access token baru
  const newAccessToken = signAccessToken({
    userId: user.id,
    email: user.email,
    name: user.name,
  });

  return sendJSON(res, 200, { accessToken: newAccessToken });
}
