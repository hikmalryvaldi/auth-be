import supabase from '../../lib/supabase.js';
import { sendJSON, handleOptions, requireAuth } from '../../lib/helpers.js';

export default async function handler(req, res) {
  if (req.method === 'OPTIONS') return handleOptions(res);
  if (req.method !== 'GET') {
    return sendJSON(res, 405, { error: 'Method tidak diizinkan' });
  }

  // Cek token — kalau tidak valid, requireAuth sudah balas 401 otomatis
  const authUser = requireAuth(req, res);
  if (!authUser) return;

  // Ambil data user terbaru dari DB
  const { data: user, error } = await supabase
    .from('users')
    .select('id, email, name')
    .eq('id', authUser.userId)
    .single();

  if (error || !user) {
    return sendJSON(res, 404, { error: 'User tidak ditemukan' });
  }

  return sendJSON(res, 200, { user });
}
