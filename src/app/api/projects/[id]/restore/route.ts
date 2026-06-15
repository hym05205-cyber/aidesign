import { NextRequest, NextResponse } from 'next/server';
import { restoreProjectToCurrent } from '@/lib/store';

// POST /api/projects/[id]/restore — 将源项目数据恢复到当前项目
export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id: targetProjectId } = await params;
  const body = await request.json();
  const { sourceProjectId } = body as { sourceProjectId: string };

  if (!sourceProjectId) {
    return NextResponse.json({ error: '缺少 sourceProjectId' }, { status: 400 });
  }

  const ok = restoreProjectToCurrent(sourceProjectId, targetProjectId);
  if (!ok) {
    return NextResponse.json({ error: '源项目不存在或恢复失败' }, { status: 404 });
  }

  return NextResponse.json({ success: true });
}
