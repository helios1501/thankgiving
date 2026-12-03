import { NextResponse } from 'next/server';
import { getOrderSummaryRecord, HttpServiceError } from '@/lib/orders';

export const dynamic = 'force-dynamic';

export async function GET(
  _req: Request,
  context: { params: Promise<{ orderId: string }> }
) {
  try {
    const { orderId } = await context.params;
    const summary = await getOrderSummaryRecord(orderId);
    return NextResponse.json(summary);
  } catch (err) {
    if (err instanceof HttpServiceError) {
      return NextResponse.json({ error: err.message }, { status: err.statusCode });
    }
    return NextResponse.json({ error: 'Lỗi hệ thống.' }, { status: 500 });
  }
}
