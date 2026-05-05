import bcrypt from 'bcryptjs';
import supabase from '../../lib/supabase.js';
import { signAccessToken, signRefreshToken } from '../../lib/jwt.js';
import { sendJSON, handleOptions } from '../../lib/helpers.js';

export default async function handler(req, res) {
  if (req.method === 'OPTIONS') return handleOptions(res);
  if (req.method !== 'POST') {
    return sendJSON(res, 405, { error: 'Method tidak diizinkan' });
  }

  const { name, email, password } = req.body;

  // Validasi input
  if (!name || !email || !password) {
    return sendJSON(res, 400, { error: 'Nama, email, dan password wajib diisi' });
  }

  if (password.length < 6) {
    return sendJSON(res, 400, { error: 'Password minimal 6 karakter' });
  }

  // Cek apakah email sudah terdaftar
  const { data: existing } = await supabase
    .from('users')
    .select('id')
    .eq('email', email.toLowerCase().trim())
    .single();

  if (existing) {
    return sendJSON(res, 409, { error: 'Email sudah terdaftar' });
  }

  // Hash password sebelum disimpan — jangan pernah simpan plain text
  // saltRounds: 10 adalah nilai standar yang aman
  const hashedPassword = await bcrypt.hash(password, 10);

  // Simpan user baru ke database
  const { data: newUser, error } = await supabase
    .from('users')
    .insert({
      name: name.trim(),
      email: email.toLowerCase().trim(),
      password: hashedPassword,
    })
    .select('id, email, name')
    .single();

  if (error) {
    console.error('Register error:', error);
    return sendJSON(res, 500, { error: 'Gagal membuat akun' });
  }

  // Langsung login setelah register — buat token
  const tokenPayload = { userId: newUser.id, email: newUser.email, name: newUser.name };

  const accessToken  = signAccessToken(tokenPayload);
  const refreshToken = signRefreshToken({ userId: newUser.id });

  await supabase.from('refresh_tokens').insert({
    user_id: newUser.id,
    token: refreshToken,
    expires_at: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString(),
  });

  return sendJSON(res, 201, {
    accessToken,
    refreshToken,
    user: { id: newUser.id, email: newUser.email, name: newUser.name },
  });
}
