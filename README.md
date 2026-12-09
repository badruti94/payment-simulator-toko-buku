# payment-simulator

Payment gateway tiruan sebagai pengganti Pakasir (yang sudah end of service).
Tujuannya supaya fitur pembayaran tidak menjadi blocker: aplikasi tetap menjalankan
flow order → QR → webhook → status `completed` → event socket.io ke frontend,
tanpa perlu akun gateway sungguhan.

Express sederhana, tanpa database. Status transaksi ada di memori dan hanya
mengenal dua nilai: `pending` dan `completed`.

## Menjalankan

```bash
cp .env.example .env    # lalu isi API_KEY
npm install
npm start               # default http://localhost:4000
```

## Halaman

| URL | Kegunaan |
| --- | --- |
| `/` | Daftar transaksi + tombol "Simulasi bayar" / "Kirim ulang webhook" |
| `/pay/:code` | Halaman tujuan QR. Ada tombol konfirmasi pembayaran. |

## API

Endpoint create/detail sengaja dibuat menyerupai API penyedia asli, supaya wallet
di aplikasi bisa berpindah penyedia hanya dengan mengganti base URL.

| Method | Path | Keterangan |
| --- | --- | --- |
| POST | `/api/transactioncreate/qris` | body `{ order_id, amount, api_key }` → `{ payment: { total_payment, payment_number, expired_at } }` |
| GET | `/api/transactiondetail` | query `order_id`, `amount`, `api_key` → `{ transaction: { status } }` |
| POST | `/api/pay/:code` | mensimulasikan pembayaran, lalu memanggil webhook |
| POST | `/api/resend/:code` | mengirim ulang webhook untuk transaksi yang sudah completed |
| GET | `/api/transactions` | daftar transaksi (JSON) |

Pembayaran yang disimulasikan dua kali tidak akan mengirim webhook dua kali.

## Webhook

Setelah status menjadi `completed`, simulator memanggil `WEBHOOK_URL` dengan body:

```json
{
  "amount": 50000,
  "order_id": "uuid-order",
  "project": "toko-buku",
  "status": "completed",
  "payment_method": "qris-simulator",
  "completed_at": "2026-12-05T21:14:49.829Z"
}
```

Kalau pengiriman gagal, pesan errornya tampil di halaman daftar dan bisa dikirim
ulang lewat tombol "Kirim ulang webhook".

## Batasan

- Status hanya di memori: restart = riwayat kosong. Status sebenarnya tetap di
  database aplikasi, dan order yang sudah `completed` tidak pernah di-cek ulang.
- Kalau dijalankan di lebih dari satu instance, tiap instance punya daftar sendiri.
- Tidak ada autentikasi selain `API_KEY` pada endpoint create/detail, dan halaman
  kontrol memang terbuka. Ini alat demo, jangan dipakai untuk uang sungguhan.
