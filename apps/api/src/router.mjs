import {
  confirmCustomerTransfer,
  createOrder,
  getOrderPaymentStatus,
  getPublicProducts,
  handleSepayWebhook,
} from './order-service.mjs';

const MAX_BODY_BYTES = 64 * 1024;
const rateBuckets = new Map();

function checkRateLimit(ip, key, limit, windowMs) {
  const now = Date.now();
  const bucketKey = `${ip}:${key}`;
  const entry = rateBuckets.get(bucketKey);
  if (!entry || now > entry.resetAt) {
    rateBuckets.set(bucketKey, { count: 1, resetAt: now + windowMs });
    return true;
  }
  if (entry.count >= limit) return false;
  entry.count += 1;
  return true;
}

function getAllowedOrigin(req) {
  const origin = req.headers.origin;
  if (!origin) return null;
  const configured = (process.env.WEB_ORIGIN || 'http://127.0.0.1:8080,http://localhost:8080')
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean);
  if (configured.includes(origin)) return origin;
  return null;
}

function sendJson(req, res, statusCode, data) {
  const allowedOrigin = getAllowedOrigin(req);
  const headers = {
    'Content-Type': 'application/json; charset=utf-8',
    'Cache-Control': 'no-store',
  };
  if (allowedOrigin) {
    headers['Access-Control-Allow-Origin'] = allowedOrigin;
    headers['Access-Control-Allow-Methods'] = 'GET,POST,OPTIONS';
    headers['Access-Control-Allow-Headers'] = 'Content-Type,Authorization';
  }
  res.writeHead(statusCode, headers);
  res.end(JSON.stringify(data));
}

async function readJsonBody(req) {
  let total = 0;
  const chunks = [];
  for await (const chunk of req) {
    total += chunk.length;
    if (total > MAX_BODY_BYTES) {
      const err = new Error('Request body too large.');
      err.statusCode = 413;
      throw err;
    }
    chunks.push(chunk);
  }
  const raw = Buffer.concat(chunks).toString('utf8').trim();
  if (!raw) return {};
  try {
    return JSON.parse(raw);
  } catch {
    const err = new Error('Invalid JSON payload.');
    err.statusCode = 400;
    throw err;
  }
}

export async function handleApiRequest(req, res) {
  const reqUrl = new URL(req.url || '/', 'http://127.0.0.1');
  const pathname = reqUrl.pathname;
  const method = (req.method || 'GET').toUpperCase();
  const clientIp = req.socket?.remoteAddress || 'unknown';

  if (method === 'OPTIONS') {
    const allowedOrigin = getAllowedOrigin(req);
    const headers = allowedOrigin
      ? {
          'Access-Control-Allow-Origin': allowedOrigin,
          'Access-Control-Allow-Methods': 'GET,POST,OPTIONS',
          'Access-Control-Allow-Headers': 'Content-Type,Authorization',
        }
      : {};
    res.writeHead(204, headers);
    res.end();
    return true;
  }

  if (!pathname.startsWith('/api/v1')) {
    return false;
  }

  try {
    if (method === 'GET' && pathname === '/api/v1/health') {
      sendJson(req, res, 200, { ok: true, service: 'merry-gather-api' });
      return true;
    }

    if (method === 'GET' && pathname === '/api/v1/products') {
      const products = await getPublicProducts();
      sendJson(req, res, 200, { products });
      return true;
    }

    if (method === 'POST' && pathname === '/api/v1/orders') {
      if (!checkRateLimit(clientIp, 'orders', 20, 60_000)) {
        sendJson(req, res, 429, { error: 'Bạn thao tác quá nhanh, vui lòng thử lại sau ít phút.' });
        return true;
      }
      const body = await readJsonBody(req);
      const order = await createOrder(body);
      sendJson(req, res, 201, order);
      return true;
    }

    const confirmMatch = pathname.match(/^\/api\/v1\/orders\/([A-Za-z0-9-]+)\/confirm-transfer$/);
    if (method === 'POST' && confirmMatch) {
      const orderId = confirmMatch[1];
      const result = await confirmCustomerTransfer(orderId);
      sendJson(req, res, 200, result);
      return true;
    }

    const statusMatch = pathname.match(/^\/api\/v1\/orders\/([A-Za-z0-9-]+)\/payment-status$/);
    if (method === 'GET' && statusMatch) {
      const orderId = statusMatch[1];
      const result = await getOrderPaymentStatus(orderId);
      sendJson(req, res, 200, result);
      return true;
    }

    if (method === 'POST' && pathname === '/api/v1/webhooks/sepay') {
      if (!checkRateLimit(clientIp, 'sepay-webhook', 60, 60_000)) {
        sendJson(req, res, 429, { error: 'Rate limit exceeded' });
        return true;
      }
      const body = await readJsonBody(req);
      const result = await handleSepayWebhook(req.headers.authorization || '', body);
      sendJson(req, res, 200, result);
      return true;
    }

    sendJson(req, res, 404, { error: 'API endpoint not found.' });
    return true;
  } catch (err) {
    const status = err.statusCode || 500;
    const message =
      status >= 500
        ? 'Hệ thống đang bận, vui lòng thử lại sau.'
        : err.message;
    if (status >= 500) {
      console.error('[API_ERROR]', err.message);
    }
    sendJson(req, res, status, { error: message });
    return true;
  }
}
