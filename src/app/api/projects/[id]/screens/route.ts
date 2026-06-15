import { NextRequest, NextResponse } from 'next/server';
import { getProject, updateProject, getScreens, updateScreen, ensureScreens } from '@/lib/store';
import type { CopyPlan } from '@/lib/types';

// PATCH /api/projects/[id]/screens — 更新屏幕数据或确认文案方案
export async function PATCH(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;
  const body = await request.json();

  // 情况1: 确认文案方案 — 将选中的文案写入 screens
  if (body.selectedFirstScreen !== undefined || body.selectedDetailPlan !== undefined || body.selectedMainImage !== undefined) {
    const project = getProject(id);
    if (!project) {
      return NextResponse.json({ error: '项目不存在' }, { status: 404 });
    }

    let copyPlan: CopyPlan | null = null;
    try {
      copyPlan = project.copyPlanJson ? JSON.parse(project.copyPlanJson) : null;
    } catch {
      // ignore
    }

    if (!copyPlan) {
      return NextResponse.json({ error: '文案规划数据不存在，请先进行文案规划' }, { status: 400 });
    }

    const selectedFirstScreen = body.selectedFirstScreen ?? 0;
    const selectedDetailPlan = body.selectedDetailPlan ?? 0;
    const selectedMainImage = body.selectedMainImage ?? 0;

    // 确保 screens 存在
    const screenCount = project.screenCount || 6;
    ensureScreens(id, screenCount);

    // Screen 0: 首屏 — 写入选中的首屏文案
    const firstPlan = copyPlan.firstScreenPlans[selectedFirstScreen];
    if (firstPlan) {
      updateScreen(id, 0, {
        headline: firstPlan.headline,
        subheadline: firstPlan.subheadline,
        bodyCopy: firstPlan.bodyCopy || '',
        imageDescription: firstPlan.visualDirection || '',
        visualStrategy: firstPlan.visualDirection || '',
      });
    }

    // Screen 1~N: 详情页 — 写入选中方案的每屏文案
    const detailPlans = copyPlan.detailScreenPlans[selectedDetailPlan] || [];
    detailPlans.forEach((screen: { title?: string; headline: string; bodyCopy: string; bullets: string[]; visualStrategy?: string }, sIdx: number) => {
      updateScreen(id, sIdx + 1, {
        headline: screen.headline,
        subheadline: screen.title || '',
        bodyCopy: screen.bodyCopy,
        bulletsJson: JSON.stringify(screen.bullets || []),
        imageDescription: '',
        visualStrategy: screen.visualStrategy || '',
      });
    });

    // 更新项目状态为 COPY_CONFIRMED，保存选择的详情页风格索引
    const selectedDetailStyleIndex = body.selectedDetailStyleIndex ?? -1;
    // 将选中索引写回 copyPlan
    copyPlan.selectedDetailStyleIndex = selectedDetailStyleIndex;
    copyPlan.selectedFirstScreen = selectedFirstScreen;
    copyPlan.selectedDetailStyle = selectedDetailPlan;
    copyPlan.selectedMainImage = selectedMainImage;
    updateProject(id, {
      status: 'COPY_CONFIRMED',
      copyPlanJson: JSON.stringify(copyPlan),
    });

    return NextResponse.json({ success: true, message: '文案方案已确认' });
  }

  // 情况2: 单个 screen 更新
  const { screenIndex, ...updates } = body;
  if (typeof screenIndex !== 'number') {
    return NextResponse.json({ error: 'screenIndex 必填' }, { status: 400 });
  }

  const updated = updateScreen(id, screenIndex, updates);
  if (!updated) {
    return NextResponse.json({ error: '屏幕不存在' }, { status: 404 });
  }

  return NextResponse.json(updated);
}
