import { NextRequest, NextResponse } from 'next/server';
import { getProject, getScreens, updateScreen, getAssets } from '@/lib/store';
import { callLLM, extractJSON } from '@/lib/llm';
import { PHASE4_SYSTEM_PROMPT } from '@/lib/prompts';
import { getTemplateById } from '@/lib/templates';
import type { AssetType } from '@/lib/types';

// POST /api/projects/[id]/assemble-prompt — Phase 4: 组装生图提示词
export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;
  const project = getProject(id);
  if (!project) {
    return NextResponse.json({ error: '项目不存在' }, { status: 404 });
  }

  const body = await request.json();
  const screenIndex = body.screenIndex as number | undefined;

  try {
    const screens = getScreens(id);
    const assets = getAssets(id);

    // 解析 copyPlanJson
    let copyPlan: Record<string, unknown> = {};
    try {
      copyPlan = project.copyPlanJson ? JSON.parse(project.copyPlanJson) : {};
    } catch { /* ignore */ }

    // 判断是否在文案规划中选择了风格参考 → 若是则不使用模板
    const hasDetailStyleSelected = typeof copyPlan.selectedDetailStyleIndex === 'number' && (copyPlan.selectedDetailStyleIndex as number) >= 0;
    const template = (!hasDetailStyleSelected && project.currentTemplateId) ? getTemplateById(project.currentTemplateId) : null;

    // 解析 styleLock / sceneLock
    let styleLock: Record<string, unknown> = {};
    let sceneLock: Record<string, unknown> = {};
    try {
      styleLock = project.styleLockJson ? JSON.parse(project.styleLockJson) : {};
    } catch { /* ignore */ }
    try {
      sceneLock = project.sceneLockJson ? JSON.parse(project.sceneLockJson) : {};
    } catch { /* ignore */ }

    // 获取选中的 detailStyleRef — 优先从 copyPlan.selectedDetailStyleIndex 读取
    const detailStyleRefs = (copyPlan.detailStyleRefs || []) as Record<string, unknown>[];
    const selectedDetailStyleFromBody = body.selectedDetailStyle as number | undefined;
    const selectedDetailStyleFromPlan = typeof copyPlan.selectedDetailStyleIndex === 'number' ? copyPlan.selectedDetailStyleIndex as number : undefined;
    const selectedDetailStyle = selectedDetailStyleFromBody ?? selectedDetailStyleFromPlan ?? 0;
    const detailStyleRef = selectedDetailStyle >= 0 ? (detailStyleRefs[selectedDetailStyle] || {}) : {};

    // 解析 productIdentity
    let productIdentity: Record<string, unknown> = {};
    try {
      productIdentity = project.productIdentityJson ? JSON.parse(project.productIdentityJson) : {};
    } catch { /* ignore */ }

    const productAssetTypes: AssetType[] = ['PRODUCT_VIEW', 'DETAIL', 'PACKAGING'];
    const productImages = assets
      .filter((a) => productAssetTypes.includes(a.type))
      .map((a) => a.path);

    // 安全提取字符串
    const safeStr = (val: unknown, fallback = ''): string => {
      if (typeof val === 'string') return val;
      if (Array.isArray(val)) return val.join('、');
      return fallback;
    };

    const screensToUpdate = screenIndex !== undefined
      ? screens.filter((s) => s.index === screenIndex)
      : screens;

    let updatedCount = 0;

    for (const screen of screensToUpdate) {
      // 构建该屏的 sceneHint
      let sceneHint = screen.visualStrategy || '';
      const sceneDetail = detailStyleRef.sceneDetail || detailStyleRef.scene;
      if (sceneDetail) {
        sceneHint = sceneHint ? `${sceneHint}。场景细节：${sceneDetail}` : String(sceneDetail);
      }

      const systemPrompt = PHASE4_SYSTEM_PROMPT
        .replace('{productName}', project.productName)
        .replace('{brandName}', project.brandName)
        .replace('{platform}', project.platform)
        .replace('{productShape}', safeStr(productIdentity.shape, '未知'))
        .replace('{productMaterial}', safeStr(productIdentity.material) || project.materialCraft || '未知')
        .replace('{productColors}', safeStr(productIdentity.colorOptions, '未知'))
        .replace('{visualKeywords}', project.visualKeywords || safeStr(productIdentity.visualKeywords) || '')
        .replace('{styleLock}', JSON.stringify(styleLock, null, 2))
        .replace('{sceneLock}', JSON.stringify(sceneLock, null, 2))
        .replace('{detailStyleRef}', JSON.stringify(detailStyleRef, null, 2))
        .replace('{headline}', screen.headline)
        .replace('{subheadline}', screen.subheadline || '')
        .replace('{bodyCopy}', screen.bodyCopy || '')
        .replace('{bullets}', screen.bulletsJson || '[]')
        .replace('{visualStrategy}', screen.visualStrategy || '')
        .replace('{sceneHint}', sceneHint)
        .replace('{templatePositivePrompt}', template?.positivePrompt || '无')
        .replace('{templateNegativePrompt}', template?.negativePrompt || '无')
        .replace('{templateTexture}', template?.textureStyle || '无')
        .replace('{templateAtmosphere}', template?.atmosphere || '无');

      const userPrompt = `请为"${screen.title}"组装生图提示词。产品图路径：${productImages.join(', ') || '无'}。画面比例：${project.aspectRatio}。`;

      const result = await callLLM(systemPrompt, userPrompt);
      const parsed = extractJSON(result) as Record<string, string>;

      updateScreen(project.id, screen.index, {
        cleanPrompt: parsed.cleanPrompt || '',
        cleanPromptNoText: parsed.cleanPromptNoText || '',
        negativePrompt: parsed.negativePrompt || '',
      });

      updatedCount++;
    }

    // 返回更新后的 screens
    const updatedScreens = getScreens(id);

    return NextResponse.json({
      message: `成功组装 ${updatedCount} 屏提示词`,
      screens: updatedScreens,
    });
  } catch (error) {
    console.error('Assemble prompt failed:', error);
    return NextResponse.json({ error: '组装提示词失败' }, { status: 500 });
  }
}
