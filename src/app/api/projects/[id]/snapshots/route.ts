import { NextRequest, NextResponse } from 'next/server';
import { getSnapshots, saveSnapshot, restoreSnapshot } from '@/lib/store';

// GET /api/projects/[id]/snapshots — 获取快照列表
export async function GET(
  _request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;
  const snapshots = getSnapshots(id);
  return NextResponse.json({ snapshots });
}

// POST /api/projects/[id]/snapshots — 创建快照
export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;
  const body = await request.json();
  const { label } = body as { label?: string };
  const snapshot = saveSnapshot(id, { type: 'MANUAL', label: label || '手动保存' });
  if (!snapshot) {
    return NextResponse.json({ error: '项目不存在' }, { status: 404 });
  }
  return NextResponse.json({ snapshot });
}

// PATCH /api/projects/[id]/snapshots — 恢复快照
export async function PATCH(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;
  const body = await request.json();
  const { snapshotId } = body as { snapshotId: string };
  const ok = restoreSnapshot(snapshotId, id);
  if (!ok) {
    return NextResponse.json({ error: '快照不存在' }, { status: 404 });
  }
  return NextResponse.json({ success: true });
}
