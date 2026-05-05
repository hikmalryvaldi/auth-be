import supabase from '../../lib/supabase.js';
import { sendJSON, handleOptions, requireAuth } from '../../lib/helpers.js';

export default async function handler(req, res) {
  if (req.method === 'OPTIONS') return handleOptions(res);

  const authUser = requireAuth(req, res);
  if (!authUser) return;

  // GET /api/orders — ambil semua pesanan milik user ini
  if (req.method === 'GET') {
    const { data: orders, error } = await supabase
      .from('orders')
      .select('*')
      .eq('user_id', authUser.userId)
      .order('created_at', { ascending: false });

    if (error) {
      return sendJSON(res, 500, { error: 'Gagal mengambil data pesanan' });
    }

    return sendJSON(res, 200, { orders });
  }

  // POST /api/orders — buat pesanan baru
  if (req.method === 'POST') {
    const { item_name, quantity, notes } = req.body;

    if (!item_name || !quantity) {
      return sendJSON(res, 400, { error: 'item_name dan quantity wajib diisi' });
    }

    const { data: order, error } = await supabase
      .from('orders')
      .insert({
        user_id:   authUser.userId,
        item_name: item_name.trim(),
        quantity:  Number(quantity),
        notes:     notes?.trim() || null,
        status:    'pending',
      })
      .select()
      .single();

    if (error) {
      return sendJSON(res, 500, { error: 'Gagal membuat pesanan' });
    }

    return sendJSON(res, 201, { order });
  }

  return sendJSON(res, 405, { error: 'Method tidak diizinkan' });
}
