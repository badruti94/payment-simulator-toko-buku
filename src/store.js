import { randomBytes } from 'node:crypto';
import { config } from './env.js';

/**
 * Penyimpanan transaksi di memori. Simulator ini memang bukan gateway sungguhan:
 * yang penting kontraknya sama seperti penyedia asli (buat QR, cek status, webhook).
 */
const byCode = new Map();
const codeByOrder = new Map();

export const STATUS = {
  pending: 'pending',
  completed: 'completed',
};

export function createPayment(orderId, amount) {
  const existingCode = codeByOrder.get(orderId);
  const existing = existingCode ? byCode.get(existingCode) : undefined;
  if (existing && existing.status === STATUS.pending) {
    return existing;
  }

  const code = `SIM${randomBytes(4).toString('hex').toUpperCase()}`;
  // 3 angka unik supaya nominalnya tidak bulat, meniru QRIS asli
  const unique = 100 + Math.floor(Math.random() * 900);
  const now = Date.now();

  const payment = {
    orderId,
    amount: Number(amount),
    totalPayment: Number(amount) + unique,
    code,
    paymentNumber: `${config.baseUrl}/pay/${code}`,
    expiredAt: new Date(now + config.expiredMinutes * 60 * 1000).toISOString(),
    createdAt: new Date(now).toISOString(),
    status: STATUS.pending,
    webhookAttempts: 0,
  };

  byCode.set(code, payment);
  codeByOrder.set(orderId, code);

  return payment;
}

export function findByOrder(orderId) {
  const code = codeByOrder.get(orderId);
  return code ? byCode.get(code) : undefined;
}

export function findByCode(code) {
  return byCode.get(String(code || '').toUpperCase());
}

export function list() {
  return [...byCode.values()].sort((a, b) =>
    a.createdAt < b.createdAt ? 1 : -1,
  );
}

export function markCompleted(payment) {
  payment.status = STATUS.completed;
  payment.completedAt = new Date().toISOString();
  return payment;
}

export async function deliverWebhook(payment) {
  const payload = {
    amount: payment.amount,
    order_id: payment.orderId,
    project: config.project,
    status: STATUS.completed,
    payment_method: 'qris-simulator',
    completed_at: payment.completedAt ?? new Date().toISOString(),
  };

  payment.webhookAttempts += 1;

  try {
    const response = await fetch(config.webhookUrl, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });
    const text = await response.text();

    if (response.ok) {
      payment.webhookDeliveredAt = new Date().toISOString();
      payment.webhookError = undefined;
      return {
        delivered: true,
        statusCode: response.status,
        message: text.slice(0, 300),
      };
    }

    payment.webhookError = `Webhook menjawab HTTP ${response.status}`;
    return {
      delivered: false,
      statusCode: response.status,
      error: payment.webhookError,
    };
  } catch (error) {
    payment.webhookError = error.message;
    return { delivered: false, error: error.message };
  }
}
