import supabase from '../../lib/supabase.js';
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

  // Hapus refresh token dari database
  // Setelah ini, token tidak bisa dipakai lagi untuk minta access token baru
  await supabase
    .from('refresh_tokens')
    .delete()
    .eq('token', refreshToken);

  return sendJSON(res, 200, { message: 'Logout berhasil' });
}
