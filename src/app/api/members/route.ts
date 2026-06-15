import { NextResponse } from 'next/server';
import { getMembers } from '@/lib/store';

export async function GET() {
  const members = getMembers();
  return NextResponse.json({ members });
}
