import { createClient } from '@supabase/supabase-js';

// Koneksi ke Supabase menggunakan Service Key (bisa bypass RLS)
// Service Key hanya dipakai di server — jangan pernah expose ke FE
const supabase = createClient(
  process.env.SUPABASE_URL,
  process.env.SUPABASE_SERVICE_KEY
);

export default supabase;
