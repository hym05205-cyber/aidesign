import { NextRequest, NextResponse } from 'next/server';
import { getProject, getScreens, updateScreen, addHistory, saveSnapshot, getAssets } from '@/lib/store';
import { callLLM, extractJSON, generateImage } from '@/lib/llm';
import { PHASE4_SYSTEM_PROMPT } from '@/lib/prompts';
import { getTemplateById } from '@/lib/templates';
import type { GenerationHistory, ScreenReferenceOptions } from '@/lib/types';

function generateId(): string {
  return Math.random().toString(36).substring(2, 10) + Date.now().toString(36);
}

// 自动为指定 screen 组装提示词（Phase 4）
async function assemblePromptForScreen(projectId: string, screenIndex: number): Promise<string | null> {
  const project = getProject(projectId);
  if (!project) return null;

  const screens = getScreens(projectId);
  const screen = screens.find((s) => s.index === screenIndex);
  if (!screen) return null;

  // 解析 copyPlan 获取选中的 detailStyleRef
  let copyPlan: Record<string, unknown> = {};
  try { copyPlan = project.copyPlanJson ? JSON.parse(project.copyPlanJson) : {}; } catch { /* ignore */ }
  const detailStyleRefs = (copyPlan.detailStyleRefs || []) as Record<string, unknown>[];
  const selectedDetailStyleIdx = typeof copyPlan.selectedDetailStyleIndex === 'number' ? copyPlan.selectedDetailStyleIndex : -1;
  const detailStyleRef = selectedDetailStyleIdx >= 0 ? (detailStyleRefs[selectedDetailStyleIdx] || {}) : {};

  // 解析 productIdentity / styleLock / sceneLock
  let productIdentity: Record<string, unknown> = {};
  try { productIdentity = project.productIdentityJson ? JSON.parse(project.productIdentityJson) : {}; } catch { /* ignore */ }
  let styleLock: Record<string, unknown> = {};
  try { styleLock = project.styleLockJson ? JSON.parse(project.styleLockJson) : {}; } catch { /* ignore */ }
  let sceneLock: Record<string, unknown> = {};
  try { sceneLock = project.sceneLockJson ? JSON.parse(project.sceneLockJson) : {}; } catch { /* ignore */ }

  const template = project.currentTemplateId ? getTemplateById(project.currentTemplateId) : null;
  const effectiveTemplate = selectedDetailStyleIdx >= 0 ? null : template;

  const safeStr = (val: unknown, fallback = ''): string => {
    if (typeof val === 'string') return val;
    if (Array.isArray(val)) return val.join('、');
    return fallback;
  };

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
    .replace('{headline}', screen.headline || '')
    .replace('{subheadline}', screen.subheadline || '')
    .replace('{bodyCopy}', screen.bodyCopy || '')
    .replace('{bullets}', screen.bulletsJson || '[]')
    .replace('{visualStrategy}', screen.visualStrategy || '')
    .replace('{sceneHint}', sceneHint)
    .replace('{templatePositivePrompt}', effectiveTemplate?.positivePrompt || '无')
    .replace('{templateNegativePrompt}', effectiveTemplate?.negativePrompt || '无')
    .replace('{templateTexture}', effectiveTemplate?.textureStyle || '无')
    .replace('{templateAtmosphere}', effectiveTemplate?.atmosphere || '无');

  try {
    const result = await callLLM(systemPrompt, `请为"${screen.title || `第 ${screen.index} 屏`}"组装生图提示词。画面比例：${project.aspectRatio}。`);
    const assembled = extractJSON(result) as {
      cleanPrompt?: string;
      cleanPromptNoText?: string;
      negativePrompt?: string;
      layout?: { textArea: string; titleAlign: string; imageFocus: string };
    };

    updateScreen(projectId, screenIndex, {
      cleanPrompt: assembled.cleanPrompt || '',
      cleanPromptNoText: assembled.cleanPromptNoText || '',
      negativePrompt: assembled.negativePrompt || '',
      layoutJson: assembled.layout ? JSON.stringify(assembled.layout) : '{}',
    });

    return assembled.cleanPrompt || null;
  } catch (error) {
    console.error('Auto-assemble prompt failed:', error);
    return null;
  }
}

// 构建参考图描述文本，注入提示词
function buildReferenceContext(
  referenceOptions: ScreenReferenceOptions | undefined,
  customReferencePath: string | null | undefined,
  assets: { id: string; type: string; path: string; filename: string }[],
): string {
  const parts: string[] = [];

  if (referenceOptions?.usePackaging) {
    const packaging = assets.find(a => a.id === referenceOptions.packagingAssetId) || assets.find(a => a.type === 'PACKAGING');
    if (packaging) {
      parts.push(`【包装图参考】请严格保持产品包装的外观和设计，包装图显示的是产品的真实包装，生图时产品包装必须与此一致，不能改变包装的颜色、图案、文字和排版。`);
    }
  }

  if (referenceOptions?.useCompetitor) {
    const competitor = assets.find(a => a.id === referenceOptions.competitorAssetId) || assets.find(a => a.type === 'COMPETITOR');
    if (competitor) {
      parts.push(`【竞品参考】参考竞品详情页的整体排版布局、视觉风格和文案排布方式，但文案内容替换为我们自己的产品文案，产品也替换为我们自己的产品。保持竞品的构图比例和视觉节奏。`);
    }
  }

  if (referenceOptions?.useModel) {
    const model = assets.find(a => a.id === referenceOptions.modelAssetId) || assets.find(a => a.type === 'MODEL_REFERENCE');
    if (model) {
      parts.push(`【模特参考】画面中需要出现模特，模特的外形、肤色、发型、气质应与参考图中的模特形象保持一致。模特使用/手持/展示产品，动作自然。`);
    }
  }

  if (customReferencePath) {
    parts.push(`【自定义参考图】请参考用户上传的参考图的整体风格、色调、构图和氛围，将产品融入该场景中。保持参考图的视觉调性和质感。`);
  }

  return parts.length > 0 ? '\n\n' + parts.join('\n\n') : '';
}

// POST /api/projects/[id]/generate — 生成图片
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
    const {
      screenIndex,
      instruction,
      customSize,
      referenceOptions,
      customReferencePath,
      overridePrompt,
    } = body as {
      screenIndex: number;
      instruction?: string;
      customSize?: { width: number; height: number };
      referenceOptions?: ScreenReferenceOptions;
      customReferencePath?: string | null;
      overridePrompt?: string;
    };

    const screens = getScreens(id);
    let screen = screens.find((s) => s.index === screenIndex);

    if (!screen) {
      return NextResponse.json({ error: '屏幕不存在，请先完成文案规划' }, { status: 404 });
    }

    // 如果有 overridePrompt（自动化设计模式），直接使用
    if (overridePrompt) {
      updateScreen(id, screenIndex, {
        cleanPrompt: overridePrompt,
        cleanPromptNoText: overridePrompt.replace(/文字|文案|标题|标语/g, '').replace(/\n{3,}/g, '\n\n'),
      });
      const updatedScreens = getScreens(id);
      screen = updatedScreens.find((s) => s.index === screenIndex);
    } else if (!screen.cleanPrompt) {
      // 如果没有 cleanPrompt，自动先组装提示词
      const assembledPrompt = await assemblePromptForScreen(id, screenIndex);
      if (!assembledPrompt) {
        return NextResponse.json({ error: '自动组装提示词失败，请先在文案规划中确认方案' }, { status: 400 });
      }
      const updatedScreens = getScreens(id);
      screen = updatedScreens.find((s) => s.index === screenIndex);
    }

    if (!screen?.cleanPrompt) {
      return NextResponse.json({ error: '提示词为空，无法生成图片' }, { status: 400 });
    }

    // 获取参考图上下文
    const assets = getAssets(id);
    const refContext = buildReferenceContext(referenceOptions, customReferencePath, assets);

    // 如果有修改意见，追加到提示词
    let finalPrompt = screen.cleanPrompt + refContext;
    let finalPromptNoText = (screen.cleanPromptNoText || '') + refContext;
    if (instruction && instruction.trim()) {
      finalPrompt = `${finalPrompt}\n\n用户修改意见：${instruction.trim()}。请在保持整体风格和排版的基础上，针对修改意见调整图片内容。`;
      if (finalPromptNoText) {
        finalPromptNoText = `${finalPromptNoText}\n\n用户修改意见：${instruction.trim()}。请在保持整体风格和排版的基础上，针对修改意见调整图片内容，但不添加任何文字。`;
      }
    }

    // 获取产品图片作为参考
    const productImages = assets.filter((a) => a.type === 'PRODUCT_VIEW' || a.type === 'DETAIL');

    // 如果勾选了包装图，加入参考
    if (referenceOptions?.usePackaging) {
      const packagingAsset = assets.find(a => a.id === referenceOptions.packagingAssetId) || assets.find(a => a.type === 'PACKAGING');
      if (packagingAsset) productImages.push(packagingAsset);
    }

    // 如果有自定义参考图，通过提示词描述即可（图片路径已在上下文中）

    // 1. 生成文案版图片
    const resultWithText = await generateImage(
      finalPrompt,
      screen.negativePrompt || '',
      project.aspectRatio,
      productImages,
      screen.screenType ?? undefined,
      customSize,
    );

    // 2. 生成无文案版图片
    let resultNoText: { imageUrl: string; revisedPrompt?: string } | null = null;
    if (finalPromptNoText) {
      resultNoText = await generateImage(
        finalPromptNoText,
        screen.negativePrompt || '',
        project.aspectRatio,
        productImages,
        screen.screenType ?? undefined,
        customSize,
      );
    }

    const updatedScreen = updateScreen(id, screenIndex, {
      status: 'IMAGE_READY',
      cleanImagePath: resultWithText.imageUrl,
      cleanImagePathNoText: resultNoText?.imageUrl || null,
      finalImagePath: resultWithText.imageUrl,
    });

    // 记录历史
    const record: GenerationHistory = {
      id: generateId(),
      projectId: id,
      screenIndex,
      version: 1,
      prompt: screen.cleanPrompt,
      negativePrompt: screen.negativePrompt,
      layout: screen.layoutJson ? JSON.parse(screen.layoutJson) : {},
      style: project.currentTemplateId || 'custom',
      cleanImagePath: resultWithText.imageUrl,
      finalImagePath: resultWithText.imageUrl,
      createdAt: new Date().toISOString(),
    };
    addHistory(id, record);

    // 自动保存快照
    const screenLabel = screen.screenType === 'FIRST_SCREEN' ? '首屏图' : screen.screenType === 'MAIN_IMAGE' ? '主图' : `详情页第${screen.index}屏`;
    saveSnapshot(id, { type: 'GENERATE', label: `${screenLabel}生成` });

    return NextResponse.json({
      screen: updatedScreen,
      revisedPrompt: resultWithText.revisedPrompt,
    });
  } catch (error) {
    console.error('Image generation failed:', error);
    return NextResponse.json({ error: '图片生成失败' }, { status: 500 });
  }
}
