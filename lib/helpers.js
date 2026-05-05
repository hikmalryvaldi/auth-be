import { verifyAccessToken } from './jwt.js';

// Shortcut kirim response JSON
export function sendJSON(res, status, data) {
  res.status(status).json(data);
}

// Handle preflight OPTIONS request (wajib untuk CORS)
export function handleOptions(res) {
  res.status(200).end();
}

// Middleware: ambil user dari Authorization header
// Kalau token valid, return payload. Kalau tidak, langsung balas 401.
export function requireAuth(req, res) {
  const authHeader = req.headers['authorization'];
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    sendJSON(res, 401, { error: 'Token tidak ditemukan' });
    return null;
  }

  const token   = authHeader.split(' ')[1];
  const payload = verifyAccessToken(token);

  if (!payload) {
    sendJSON(res, 401, { error: 'Token tidak valid atau sudah expired' });
    return null;
  }

  return payload; // { userId, email, name, iat, exp }
}
