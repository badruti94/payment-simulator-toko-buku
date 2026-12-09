import express from 'express';
import { config } from './src/env.js';
import {
  STATUS,
  createPayment,
  deliverWebhook,
  findByCode,
  findByOrder,
  list,
  markCompleted,
} from './src/store.js';
import { layout, listPage, payPage, resultPage } from './src/pages.js';

const app = express();
app.use(express.json());
app.use(express.urlencoded({ extended: false }));

const requireApiKey = (req, res, next) => {
  const key = req.body?.api_key ?? req.query?.api_key ?? req.get('x-api-key');
  if (key !== config.apiKey) {
    return res.status(401).json({ message: 'api_key tidak valid' });
  }
  return next();
};

// ---------- API ala penyedia asli (dipakai wallet aplikasi) ----------

app.post('/api/transactioncreate/qris', requireApiKey, (req, res) => {
  const { order_id: orderId, amount } = req.body ?? {};
  if (!orderId || !amount) {
    return res.status(400).json({ message: 'order_id dan amount wajib diisi' });
  }

  const payment = createPayment(orderId, amount);
  console.log(
    `[create] order=${payment.orderId} code=${payment.code} total=${payment.totalPayment}`,
  );

  return res.json({
    payment: {
      total_payment: payment.totalPayment,
      payment_number: payment.paymentNumber,
      expired_at: payment.expiredAt,
    },
  });
});

app.get('/api/transactiondetail', requireApiKey, (req, res) => {
  const payment = findByOrder(String(req.query.order_id ?? ''));

  return res.json({
    transaction: {
      status: payment ? payment.status : STATUS.pending,
    },
  });
});

// ---------- Simulasi bayar ----------

const pay = async (code) => {
  const payment = findByCode(code);
  if (!payment) {
    return { notFound: true };
  }

  if (payment.status === STATUS.completed) {
    return {
      payment,
      webhook: {
        delivered: Boolean(payment.webhookDeliveredAt),
        message: 'Sudah completed, webhook tidak dikirim ulang',
      },
    };
  }

  markCompleted(payment);
  console.log(`[pay] order=${payment.orderId} code=${payment.code} completed`);
  const webhook = await deliverWebhook(payment);

  return { payment, webhook };
};

app.get('/pay/:code', (req, res) => {
  const payment = findByCode(req.params.code);
  if (!payment) {
    return res
      .status(404)
      .send(layout('Tidak ditemukan', '<p class="lead">Transaksi tidak ditemukan.</p>'));
  }

  return res.send(payPage(payment));
});

app.post('/pay/:code', async (req, res) => {
  const result = await pay(req.params.code);
  if (result.notFound) {
    return res
      .status(404)
      .send(layout('Tidak ditemukan', '<p class="lead">Transaksi tidak ditemukan.</p>'));
  }

  return res.send(resultPage(result.payment, result.webhook));
});

app.post('/api/pay/:code', async (req, res) => {
  const result = await pay(req.params.code);
  if (result.notFound) {
    return res.status(404).json({ message: 'Transaksi tidak ditemukan' });
  }

  return res.json({
    status: result.payment.status,
    order_id: result.payment.orderId,
    webhook: result.webhook,
  });
});

app.post('/api/resend/:code', async (req, res) => {
  const payment = findByCode(req.params.code);
  if (!payment) {
    return res.status(404).json({ message: 'Transaksi tidak ditemukan' });
  }
  if (payment.status !== STATUS.completed) {
    return res.status(400).json({ message: 'Transaksi belum dibayar' });
  }

  const webhook = await deliverWebhook(payment);

  return res.json({ status: payment.status, order_id: payment.orderId, webhook });
});

app.get('/api/transactions', (req, res) => {
  res.json({ data: list() });
});

// ---------- Halaman kontrol ----------

app.get('/', (req, res) => {
  res.send(listPage(list()));
});

app.use((req, res) => {
  res.status(404).json({ message: 'Tidak ditemukan' });
});

app.listen(config.port, () => {
  console.log(`[payment-simulator] jalan di ${config.baseUrl}`);
  console.log(`[payment-simulator] webhook -> ${config.webhookUrl}`);
  console.log(
    `[payment-simulator] api_key   -> ${config.apiKey.slice(0, 4)}**** (lihat .env)`,
  );
});
