import { NextRequest, NextResponse } from 'next/server';
import { processSepayWebhook } from '@/lib/sepay';

export async function POST(req: NextRequest) {
  try {
    const authHeader = req.headers.get('authorization') || '';
    const payload = await req.json();
    const result = await processSepayWebhook(authHeader, payload);
    return NextResponse.json(result.body, { status: result.status });
  } catch {
    return NextResponse.json({ error: 'Invalid webhook payload.' }, { status: 400 });
  }
}
