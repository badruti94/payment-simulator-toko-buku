import { config } from './env.js';

const escape = (value) =>
  String(value).replace(
    /[&<>"']/g,
    (char) =>
      ({
        '&': '&amp;',
        '<': '&lt;',
        '>': '&gt;',
        '"': '&quot;',
        "'": '&#39;',
      })[char],
  );

export function layout(title, content) {
  return `<!DOCTYPE html>
<html lang="id">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${escape(title)}</title>
<style>
  :root { color-scheme: dark; }
  body { margin: 0; padding: 2rem 1.25rem; background: #0d0f12; color: #e7e9ee;
         font-family: system-ui, -apple-system, Segoe UI, Roboto, sans-serif; }
  main { max-width: 980px; margin: 0 auto; }
  h1 { font-size: 1.35rem; margin: 0 0 .35rem; }
  h1 span { color: #6ea8fe; }
  .lead { color: #9aa4b2; max-width: 64ch; line-height: 1.5; margin: 0 0 1.5rem; }
  table { width: 100%; border-collapse: collapse; background: #14171c;
          border: 1px solid #22262e; border-radius: 10px; overflow: hidden; }
  th, td { padding: .65rem .75rem; text-align: left; border-bottom: 1px solid #22262e;
           font-size: .9rem; vertical-align: top; }
  thead th { background: #191d23; color: #9aa4b2; font-weight: 600; }
  tr:last-child td { border-bottom: none; }
  .mono { font-family: ui-monospace, SFMono-Regular, Menlo, monospace; font-size: .8rem; }
  .badge { display: inline-block; padding: .15rem .5rem; border-radius: 999px;
           font-size: .75rem; font-weight: 600; }
  .badge.pending { background: #4a3a12; color: #ffd479; }
  .badge.completed { background: #15391f; color: #7ee2a8; }
  button { background: #2f6fed; color: #fff; border: 0; border-radius: 8px;
           padding: .45rem .85rem; font-size: .85rem; font-weight: 600; cursor: pointer; }
  button:hover { background: #1e5bd6; }
  .empty { color: #9aa4b2; text-align: center; padding: 1.5rem; }
  .foot { color: #6b7480; font-size: .8rem; margin-top: 1rem; }
  .msg { color: #7ee2a8; font-size: .85rem; min-height: 1.2em; }
  .ok { color: #7ee2a8; }
  .err { color: #ff8f8f; font-size: .78rem; margin-top: .3rem; }
  a { color: #6ea8fe; }
</style>
</head>
<body>
<main>
  <h1>Payment <span>Simulator</span></h1>
  ${content}
</main>
</body>
</html>`;
}

export function listPage(payments) {
  const rows = payments
    .map((payment) => {
      const done = payment.status === 'completed';
      const badge = `<span class="badge ${payment.status}">${payment.status}</span>`;
      const action = done
        ? `<button onclick="act('${payment.code}','resend')">Kirim ulang webhook</button>`
        : `<button onclick="act('${payment.code}','pay')">Simulasi bayar</button>`;

      return `<tr>
        <td>${escape(new Date(payment.createdAt).toLocaleString('id-ID'))}</td>
        <td class="mono">${escape(payment.orderId)}</td>
        <td>Rp ${payment.totalPayment.toLocaleString('id-ID')}</td>
        <td class="mono">${escape(payment.code)}</td>
        <td>${badge}${
          payment.webhookError
            ? `<div class="err">${escape(payment.webhookError)}</div>`
            : ''
        }</td>
        <td>${action}</td>
      </tr>`;
    })
    .join('');

  const body = rows
    ? rows
    : '<tr><td colspan="6" class="empty">Belum ada transaksi. Buat order di aplikasi, halaman ini terisi otomatis.</td></tr>';

  return layout(
    'Payment Simulator',
    `
    <p class="lead">Pengganti Pakasir untuk demo. QR yang ditampilkan aplikasi mengarah ke halaman
    ini, jadi pembayaran bisa disimulasikan tanpa uang sungguhan. Webhook dikirim ke
    <span class="mono">${escape(config.webhookUrl)}</span>.</p>
    <table>
      <thead>
        <tr><th>Waktu</th><th>Order</th><th>Nominal</th><th>Kode</th><th>Status</th><th>Aksi</th></tr>
      </thead>
      <tbody>${body}</tbody>
    </table>
    <p id="msg" class="msg"></p>
    <p class="foot">Auto-refresh 5 detik. Status di aplikasi hanya berubah setelah webhook berhasil dikirim.</p>
    <script>
      const act = async (code, path) => {
        const el = document.getElementById('msg');
        el.textContent = 'Memproses ' + code + '...';
        try {
          const res = await fetch('/api/' + path + '/' + code, { method: 'POST' });
          const data = await res.json();
          el.textContent = code + ' -> ' + JSON.stringify(data.webhook ?? data);
        } catch (e) {
          el.textContent = 'Gagal: ' + e.message;
        }
        setTimeout(() => location.reload(), 1200);
      };
      setTimeout(() => location.reload(), 5000);
    </script>
    `,
  );
}

export function payPage(payment) {
  const done = payment.status === 'completed';

  return layout(
    'Bayar QR (simulasi)',
    `
    <p class="lead">Halaman tujuan QR. Menekan tombol di bawah menandai transaksi sebagai
    <b>completed</b>, lalu mengirim webhook ke aplikasi.</p>
    <table>
      <tbody>
        <tr><th>Order</th><td class="mono">${escape(payment.orderId)}</td></tr>
        <tr><th>Nominal</th><td>Rp ${payment.totalPayment.toLocaleString('id-ID')}</td></tr>
        <tr><th>Kode</th><td class="mono">${escape(payment.code)}</td></tr>
        <tr><th>Status</th><td>${escape(payment.status)}</td></tr>
        <tr><th>Kedaluwarsa</th><td>${escape(payment.expiredAt)}</td></tr>
      </tbody>
    </table>
    ${
      done
        ? '<p class="ok">Transaksi ini sudah dibayar.</p>'
        : `<form method="post" action="/pay/${escape(payment.code)}">
             <p><button type="submit">Bayar sekarang (simulasi)</button></p>
           </form>`
    }
    <p><a href="/">Kembali ke daftar transaksi</a></p>
    `,
  );
}

export function resultPage(payment, webhook) {
  const webhookText = webhook.delivered
    ? `terkirim (HTTP ${webhook.statusCode})`
    : `GAGAL: ${escape(webhook.error ?? 'tidak diketahui')}`;

  return layout(
    'Hasil simulasi pembayaran',
    `
    <p class="lead">Transaksi <span class="mono">${escape(payment.code)}</span> berstatus
    <b>${escape(payment.status)}</b>.</p>
    <table>
      <tbody>
        <tr><th>Order</th><td class="mono">${escape(payment.orderId)}</td></tr>
        <tr><th>Nominal</th><td>Rp ${payment.totalPayment.toLocaleString('id-ID')}</td></tr>
        <tr><th>Webhook</th><td>${webhookText}</td></tr>
      </tbody>
    </table>
    <p><a href="/">Kembali ke daftar transaksi</a></p>
    `,
  );
}
