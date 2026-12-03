import { NextResponse } from 'next/server';
import { confirmCustomerTransferRecord, HttpServiceError } from '@/lib/orders';

export async function POST(
  _req: Request,
  context: { params: Promise<{ orderId: string }> }
) {
  try {
    const { orderId } = await context.params;
    const result = await confirmCustomerTransferRecord(orderId);
    return NextResponse.json(result);
  } catch (err) {
    if (err instanceof HttpServiceError) {
      return NextResponse.json({ error: err.message }, { status: err.statusCode });
    }
    return NextResponse.json({ error: 'Lỗi hệ thống.' }, { status: 500 });
  }
}
