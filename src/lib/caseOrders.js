// Orders and judgments on a matter. The user picks the one being challenged; nothing is
// chosen automatically. No AI here.

import { base44 } from '@/api/base44Client';
import { formatDate } from '@/lib/caseflow';

export const ORDER_STATUSES = ['Background', 'Under appeal', 'Already decided'];

export const PERMISSION_STATUSES = [
  'Not yet sought',
  'Granted by the lower court',
  'Granted by the appeal court',
  'Refused at a hearing by the appeal court',
  'Refused on paper by the appeal court',
];

export const DECISION_CATEGORIES = ['Judgments', 'Orders'];

function documentDate(document) {
  return document?.confirmed_date || document?.document_date || document?.detected_date || '';
}

export function targetOrder(orders = []) {
  return orders.find((order) => order.status === 'Target') || null;
}

export function orderLabel(order) {
  if (!order) return '';
  return [order.judge || 'Judge not recorded', formatDate(order.order_date) || 'date not recorded', order.court]
    .filter(Boolean)
    .join(', ');
}

export function shortOrder(order) {
  if (!order) return '';
  return [order.judge, formatDate(order.order_date)].filter(Boolean).join(', ');
}

// One record for every judgment and order in the case file that does not have one yet. The
// record starts with "Not set" so no order is ever treated as the target by default.
export async function ensureOrders({ matter, documents = [], existing = [] }) {
  const known = new Set(existing.map((order) => order.document_id).filter(Boolean));
  const missing = documents.filter(
    (document) => DECISION_CATEGORIES.includes(document.category) && !known.has(document.id)
  );
  if (!missing.length) return existing;

  const created = [];
  for (const document of missing) {
    created.push(
      await base44.entities.CaseOrder.create({
        matter_id: document.matter_id,
        document_id: document.id,
        file_name: document.file_name,
        order_date: documentDate(document) || undefined,
        court: matter?.court || '',
        judge: '',
        result: '',
        status: 'Not set',
        source: 'Document',
      })
    );
  }
  return [...existing, ...created];
}

// Choosing one order makes it the target and puts any previous target back to background.
export async function chooseTarget(orders = [], orderId) {
  const updates = [];
  orders.forEach((order) => {
    if (order.id === orderId && order.status !== 'Target') updates.push({ id: order.id, status: 'Target' });
    if (order.id !== orderId && order.status === 'Target') updates.push({ id: order.id, status: 'Background' });
  });
  if (updates.length) await base44.entities.CaseOrder.bulkUpdate(updates);
}

export function isUnderAppeal(order) {
  return order?.status === 'Under appeal';
}

export function backgroundOrders(orders = []) {
  return orders.filter((order) => order.status !== 'Target');
}