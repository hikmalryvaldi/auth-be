# Panduan Deploy: Auth BE ke Vercel + Supabase

## Gambaran Besar

```
GitHub (kode) → Vercel (jalankan API) → Supabase (database)
```

Setiap kali kamu push ke GitHub, Vercel otomatis deploy ulang. Supabase menyimpan semua data user dan token.

---

## Bagian 1: Setup Supabase (database)

### 1.1 Buat akun dan project

1. Buka **https://supabase.com** → klik **Start your project**
2. Login dengan GitHub (lebih mudah)
3. Klik **New project**
4. Isi:
   - **Name**: `auth-be` (atau nama bebas)
   - **Database Password**: buat password yang kuat, **simpan ini** — dibutuhkan nanti
   - **Region**: pilih yang terdekat, misalnya `Southeast Asia (Singapore)`
5. Klik **Create new project** → tunggu ~2 menit sampai selesai

---

### 1.2 Buat tabel di database

Buka **SQL Editor** (menu kiri) → klik **New query** → paste SQL berikut → klik **Run**:

```sql
-- Tabel users
CREATE TABLE users (
  id         UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name       TEXT NOT NULL,
  email      TEXT UNIQUE NOT NULL,
  password   TEXT NOT NULL,
  created_at TIMESTAMPTZ DEFAULT now()
);

-- Tabel refresh_tokens
-- Menyimpan refresh token yang aktif — dihapus saat logout
CREATE TABLE refresh_tokens (
  id         UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id    UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  token      TEXT UNIQUE NOT NULL,
  expires_at TIMESTAMPTZ NOT NULL,
  created_at TIMESTAMPTZ DEFAULT now()
);

-- Tabel orders
CREATE TABLE orders (
  id         UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id    UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  item_name  TEXT NOT NULL,
  quantity   INTEGER NOT NULL DEFAULT 1,
  notes      TEXT,
  status     TEXT NOT NULL DEFAULT 'pending',
  created_at TIMESTAMPTZ DEFAULT now()
);

-- Index supaya query lebih cepat
CREATE INDEX ON refresh_tokens(token);
CREATE INDEX ON orders(user_id);
```

Kalau muncul pesan **Success. No rows returned** — berarti berhasil ✓

---

### 1.3 Ambil kredensial Supabase

1. Buka **Project Settings** (icon gear di sidebar kiri bawah)
2. Klik **API**
3. Catat dua nilai ini:
   - **Project URL** → ini yang jadi `SUPABASE_URL`
   - **service_role** (bukan anon!) → ini yang jadi `SUPABASE_SERVICE_KEY`

> ⚠️ **Jangan gunakan `anon key` untuk server.** Pakai `service_role` karena server perlu bypass Row Level Security.

---

## Bagian 2: Siapkan kode di GitHub

### 2.1 Buat repository baru

1. Buka **https://github.com** → klik **+** → **New repository**
2. Nama repo: `auth-be`
3. Biarkan **Public** (atau Private juga bisa)
4. Jangan centang apapun → klik **Create repository**

### 2.2 Upload kode

Kalau kamu pakai terminal:

```bash
cd auth-be           # masuk ke folder project
git init
git add .
git commit -m "initial commit"
git branch -M main
git remote add origin https://github.com/USERNAME/auth-be.git
git push -u origin main
```

Ganti `USERNAME` dengan username GitHub kamu.

**Atau kalau tidak mau pakai terminal:**
- Buka GitHub repo yang baru dibuat
- Klik **uploading an existing file**
- Drag and drop semua file project ke sana
- Klik **Commit changes**

---

## Bagian 3: Deploy ke Vercel

### 3.1 Buat akun dan import project

1. Buka **https://vercel.com** → **Sign Up** → pilih **Continue with GitHub**
2. Setelah masuk, klik **Add New** → **Project**
3. Cari repo `auth-be` yang baru dibuat → klik **Import**
4. Di halaman konfigurasi:
   - **Framework Preset**: pilih **Other**
   - Biarkan sisanya default
5. **Jangan klik Deploy dulu** — kita isi environment variables terlebih dahulu

### 3.2 Isi environment variables

Masih di halaman yang sama, scroll ke bawah ke bagian **Environment Variables**.

Tambahkan satu per satu:

| Name | Value |
|------|-------|
| `SUPABASE_URL` | URL dari Supabase tadi |
| `SUPABASE_SERVICE_KEY` | service_role key dari Supabase |
| `JWT_SECRET` | string acak panjang — buat di https://generate-secret.vercel.app/64 |
| `JWT_REFRESH_SECRET` | string acak lain yang berbeda — generate lagi dari link yang sama |

Setelah semua terisi → klik **Deploy**

### 3.3 Tunggu deploy selesai

Vercel akan build dan deploy otomatis. Prosesnya sekitar 1–2 menit.

Setelah selesai, kamu dapat URL seperti: `https://auth-be-username.vercel.app`

**API kamu sudah live!** 🎉

---

## Bagian 4: Test API

Gunakan [Hoppscotch](https://hoppscotch.io) (gratis, di browser) atau Postman untuk test.

### Test register

```
POST https://auth-be-username.vercel.app/api/auth/register
Content-Type: application/json

{
  "name": "Budi Santoso",
  "email": "budi@example.com",
  "password": "rahasia123"
}
```

Response yang diharapkan:
```json
{
  "accessToken": "eyJ...",
  "refreshToken": "eyJ...",
  "user": { "id": "...", "email": "budi@example.com", "name": "Budi Santoso" }
}
```

### Test login

```
POST https://auth-be-username.vercel.app/api/auth/login
Content-Type: application/json

{
  "email": "budi@example.com",
  "password": "rahasia123"
}
```

### Test protected endpoint

```
GET https://auth-be-username.vercel.app/api/orders
Authorization: Bearer eyJ... (access token dari login)
```

### Test refresh token

```
POST https://auth-be-username.vercel.app/api/auth/refresh
Content-Type: application/json

{
  "refreshToken": "eyJ... (refresh token dari login)"
}
```

### Test logout

```
POST https://auth-be-username.vercel.app/api/auth/logout
Content-Type: application/json

{
  "refreshToken": "eyJ... (refresh token)"
}
```

---

## Bagian 5: Pakai dari frontend

Ini yang perlu diubah di kode FE kamu (dari auth manual):

```javascript
// Ganti BASE_URL dengan URL Vercel kamu
const BASE_URL = 'https://auth-be-username.vercel.app';

async function login(email, password) {
  const res = await fetch(`${BASE_URL}/api/auth/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email, password })
  });
  const data = await res.json();
  if (!res.ok) throw new Error(data.error);

  // Simpan kedua token
  localStorage.setItem('token', data.accessToken);
  localStorage.setItem('refreshToken', data.refreshToken);
  localStorage.setItem('user', JSON.stringify(data.user));

  return data;
}
```

---

## Referensi endpoint

| Method | Endpoint | Auth? | Fungsi |
|--------|----------|-------|--------|
| POST | `/api/auth/register` | Tidak | Daftar akun baru |
| POST | `/api/auth/login` | Tidak | Login, dapat token |
| POST | `/api/auth/logout` | Tidak* | Invalidate refresh token |
| POST | `/api/auth/refresh` | Tidak* | Minta access token baru |
| GET | `/api/auth/me` | Ya | Info user yang login |
| GET | `/api/orders` | Ya | Semua pesanan user |
| POST | `/api/orders` | Ya | Buat pesanan baru |
| GET | `/api/orders/[id]` | Ya | Detail satu pesanan |
| PUT | `/api/orders/[id]` | Ya | Update pesanan |
| DELETE | `/api/orders/[id]` | Ya | Hapus pesanan |

*Tidak butuh access token, tapi butuh refresh token di body request.

---

## Kalau ada error

**Deploy gagal di Vercel:**
- Cek tab **Deployments** di Vercel → klik deployment yang gagal → lihat log error

**API balas 500:**
- Buka Vercel dashboard → **Logs** → lihat error detail

**"Supabase connection failed":**
- Pastikan `SUPABASE_URL` dan `SUPABASE_SERVICE_KEY` sudah diisi dengan benar di Vercel

**Tabel belum dibuat:**
- Balik ke Supabase SQL Editor, jalankan ulang SQL di bagian 1.2
