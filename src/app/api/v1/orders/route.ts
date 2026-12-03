import { NextRequest, NextResponse } from 'next/server';
import { createOrderRecord, HttpServiceError } from '@/lib/orders';

export async function POST(req: NextRequest) {
  try {
    const raw = await req.text();
    if (raw.length > 64 * 1024) {
      return NextResponse.json({ error: 'Request body too large.' }, { status: 413 });
    }
    const payload = raw ? JSON.parse(raw) : {};
    const result = await createOrderRecord(payload);
    return NextResponse.json(result, { status: 201 });
  } catch (err) {
    if (err instanceof HttpServiceError) {
      return NextResponse.json({ error: err.message }, { status: err.statusCode });
    }
    if (err instanceof SyntaxError) {
      return NextResponse.json({ error: 'Invalid JSON payload.' }, { status: 400 });
    }
    console.error('[POST /api/v1/orders]', err);
    return NextResponse.json(
      { error: 'Hệ thống đang bận, vui lòng thử lại sau.' },
      { status: 500 }
    );
  }
}
