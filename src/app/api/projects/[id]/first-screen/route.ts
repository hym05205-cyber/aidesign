import { NextRequest, NextResponse } from 'next/server';
import { getProject, updateProject } from '@/lib/store';

// POST /api/projects/[id]/first-screen — 首屏确认
export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;
  const project = getProject(id);
  if (!project) {
    return NextResponse.json({ error: '项目不存在' }, { status: 404 });
  }

  try {
    const body = await request.json();
    const { action } = body;

    if (action === 'approve') {
      const updated = updateProject(id, {
        firstScreenApproved: true,
        status: 'FIRST_SCREEN_APPROVED',
        completedPhases: [...new Set([...project.completedPhases, 'FIRST_SCREEN_APPROVED'])],
      });
      return NextResponse.json({ project: updated });
    }

    return NextResponse.json({ error: '未知操作' }, { status: 400 });
  } catch (error) {
    console.error('First screen action failed:', error);
    return NextResponse.json({ error: '操作失败' }, { status: 500 });
  }
}
