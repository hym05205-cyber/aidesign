import { NextRequest, NextResponse } from 'next/server';
import { createProject, listProjects, getOrCreateDefaultProject, getAssets, getScreens, getSnapshots } from '@/lib/store';
import { getUserIdFromRequest } from '@/lib/auth';

function generateId(): string {
  return Math.random().toString(36).substring(2, 10) + Date.now().toString(36);
}

// GET /api/projects — 获取项目列表（支持 ?default=1 获取首个项目）
export async function GET(request: NextRequest) {
  const userId = await getUserIdFromRequest(request);

  const searchParams = request.nextUrl.searchParams;
  const isDefault = searchParams.get('default') === '1';

  if (isDefault) {
    const project = getOrCreateDefaultProject(userId);
    return NextResponse.json({
      project,
      assets: getAssets(project.id),
      screens: getScreens(project.id),
      history: getSnapshots(project.id),
      userId,
    });
  }

  const projects = listProjects(userId);
  return NextResponse.json({ projects, userId });
}

// POST /api/projects — 创建项目
export async function POST(request: NextRequest) {
  try {
    const userId = await getUserIdFromRequest(request);
    const body = await request.json();
    const {
      name,
      productName,
      brandName,
      platform,
      aspectRatio,
      screenCount,
      baseInfo,
      visualKeywords,
      productSize,
      materialCraft,
      targetAudience,
      sellingPoints,
    } = body;

    const project = createProject({
      name: name || '我的项目',
      productName: productName || '',
      brandName: brandName || '',
      platform: platform || 'Tmall / JD / Shopify',
      aspectRatio: aspectRatio || '9:16',
      screenCount: screenCount || 6,
      baseInfo: baseInfo || '',
      visualKeywords: visualKeywords || '',
      productSize: productSize || '',
      materialCraft: materialCraft || '',
      targetAudience: targetAudience || '',
      sellingPoints: sellingPoints || '',
    }, userId);

    return NextResponse.json(project, { status: 201 });
  } catch {
    return NextResponse.json({ error: '创建项目失败' }, { status: 500 });
  }
}
