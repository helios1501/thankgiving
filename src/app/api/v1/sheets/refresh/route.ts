import { NextResponse } from 'next/server';
import { clearGoogleSheetCache } from '@/lib/google-sheets';
import { clearSiteContentCache } from '@/lib/sheet-content';

export async function POST() {
  clearGoogleSheetCache();
  clearSiteContentCache();
  return NextResponse.json({ ok: true, message: 'Đã làm mới cache Google Sheets.' });
}
