/**
 * In-memory order store.
 *
 * Orders are NOT persisted to disk or to Google Sheets. When a customer places
 * an order the details are emailed to the shop owner; this store only keeps
 * the order in memory for the lifetime of the server process so the customer
 * can be shown the QR payment screen and confirm their transfer.
 *
 * Consequence: restarting the server clears all pending orders.
 */

export interface OrderItemRecord {
  slug: string;
  name: string;
  sku: string;
  quantity: number;
  priceVnd: number;
  lineTotalVnd: number;
}

export interface OrderRecord {
  orderId: string;
  paymentCode: string;
  status: string;
  paymentMethod: string;
  paymentStatus: string;
  customerName: string;
  customerPhone: string;
  customerEmail: string;
  shippingAddress: string;
  shippingNote: string;
  subtotalVnd: number;
  shippingFeeVnd: number;
  discountVnd: number;
  totalVnd: number;
  paidAt: string | null;
  items: OrderItemRecord[];
  createdAt: string;
  updatedAt: string;
}

const globalStore = globalThis as unknown as {
  __mgOrders?: Map<string, OrderRecord>;
};

function store(): Map<string, OrderRecord> {
  if (!globalStore.__mgOrders) {
    globalStore.__mgOrders = new Map<string, OrderRecord>();
  }
  return globalStore.__mgOrders;
}

/** Stores a newly created order and returns it. */
export function putOrder(order: OrderRecord): OrderRecord {
  store().set(order.orderId, order);
  return order;
}

/** Returns the order with the given id, or undefined. */
export function getOrder(orderId: string): OrderRecord | undefined {
  return store().get(orderId);
}

/**
 * Updates an existing order with the given changes and returns the updated
 * record, or undefined when the order does not exist.
 */
export function patchOrder(
  orderId: string,
  patch: Partial<OrderRecord>
): OrderRecord | undefined {
  const existing = store().get(orderId);
  if (!existing) return undefined;
  const next: OrderRecord = {
    ...existing,
    ...patch,
    updatedAt: new Date().toISOString(),
  };
  store().set(orderId, next);
  return next;
}

/** Finds an order by its payment code (used to match a bank transfer). */
export function findOrderByPaymentCode(paymentCode: string): OrderRecord | undefined {
  const target = paymentCode.trim().toUpperCase();
  if (!target) return undefined;
  for (const order of store().values()) {
    if (order.paymentCode.toUpperCase() === target) return order;
  }
  return undefined;
}

/** All orders currently held in memory. */
export function listOrders(): OrderRecord[] {
  return [...store().values()];
}

/** Number of orders currently held in memory (diagnostics only). */
export function orderCount(): number {
  return store().size;
}
