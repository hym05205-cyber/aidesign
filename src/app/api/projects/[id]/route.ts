import { NextRequest, NextResponse } from 'next/server';
import { getProject, updateProject, getAssets, getScreens, getHistory, createProject } from '@/lib/store';

// GET /api/projects/[id] — 获取项目详情（default 自动创建）
export async function GET(
  _request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;
  let project = getProject(id);
  if (!project) {
    if (id === 'default') {
      project = createProject({ name: '我的项目', productName: '', brandName: '', platform: 'Tmall / JD / Shopify', aspectRatio: '9:16', screenCount: 6, baseInfo: '', visualKeywords: '', productSize: '', materialCraft: '', targetAudience: '', sellingPoints: '' });
    } else {
      return NextResponse.json({ error: '项目不存在' }, { status: 404 });
    }
  }

  return NextResponse.json({
    project,
    assets: getAssets(project.id),
    screens: getScreens(project.id),
    history: getHistory(project.id),
  });
}

// PATCH /api/projects/[id] — 更新项目
export async function PATCH(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;
  const body = await request.json();
  const updated = updateProject(id, body);
  if (!updated) {
    return NextResponse.json({ error: '项目不存在' }, { status: 404 });
  }
  return NextResponse.json(updated);
}
