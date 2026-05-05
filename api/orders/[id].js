import supabase from '../../lib/supabase.js';
import { sendJSON, handleOptions, requireAuth } from '../../lib/helpers.js';

export default async function handler(req, res) {
  if (req.method === 'OPTIONS') return handleOptions(res);

  const authUser = requireAuth(req, res);
  if (!authUser) return;

  const { id } = req.query;

  // Cek dulu apakah order ini ada DAN milik user yang request
  // Penting: jangan biarkan user A akses order milik user B
  const { data: order, error: findError } = await supabase
    .from('orders')
    .select('*')
    .eq('id', id)
    .eq('user_id', authUser.userId)  // ← ini yang mencegah akses silang
    .single();

  if (findError || !order) {
    return sendJSON(res, 404, { error: 'Pesanan tidak ditemukan' });
  }

  // GET /api/orders/[id]
  if (req.method === 'GET') {
    return sendJSON(res, 200, { order });
  }

  // PUT /api/orders/[id] — update pesanan
  if (req.method === 'PUT') {
    const { item_name, quantity, notes, status } = req.body;

    const updateData = {};
    if (item_name) updateData.item_name = item_name.trim();
    if (quantity)  updateData.quantity  = Number(quantity);
    if (notes !== undefined) updateData.notes = notes?.trim() || null;
    if (status)    updateData.status    = status;

    const { data: updated, error } = await supabase
      .from('orders')
      .update(updateData)
      .eq('id', id)
      .select()
      .single();

    if (error) {
      return sendJSON(res, 500, { error: 'Gagal mengupdate pesanan' });
    }

    return sendJSON(res, 200, { order: updated });
  }

  // DELETE /api/orders/[id]
  if (req.method === 'DELETE') {
    const { error } = await supabase
      .from('orders')
      .delete()
      .eq('id', id);

    if (error) {
      return sendJSON(res, 500, { error: 'Gagal menghapus pesanan' });
    }

    return sendJSON(res, 200, { message: 'Pesanan berhasil dihapus' });
  }

  return sendJSON(res, 405, { error: 'Method tidak diizinkan' });
}
