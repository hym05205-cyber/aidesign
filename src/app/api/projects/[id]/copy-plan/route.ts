import { NextRequest, NextResponse } from 'next/server';
import { callVisionLLM, extractJSON } from '@/lib/llm';
import { getProject, updateProject, getAssets, ensureScreens, saveSnapshot } from '@/lib/store';
import { getCopyPlanPrompt } from '@/lib/prompt-loader';
import type { CopyPlan, FirstScreenCopyPlan, DetailScreenCopyPlan, MainImageCopyPlan, DetailStyleReference, FABEHighlight } from '@/lib/types';

export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;
  const project = getProject(id);
  if (!project) {
    return NextResponse.json({ error: '项目不存在' }, { status: 404 });
  }

  // 收集产品参考图
  const assets = getAssets(id);
  const productImageInputs = assets
    .filter(a => a.type === 'PRODUCT_VIEW' || a.type === 'DETAIL' || a.type === 'PACKAGING')
    .map(a => ({ url: a.path, mimeType: a.mimeType }));

  // 解析已有的产品分析
  let productIdentity: Record<string, unknown> = {};
  try {
    productIdentity = JSON.parse(project.productIdentityJson || '{}');
  } catch { /* ignore */ }

  // 解析风格场景
  let styleLock: Record<string, unknown> = {};
  let sceneLock: Record<string, unknown> = {};
  try {
    styleLock = JSON.parse(project.styleLockJson || '{}');
    sceneLock = JSON.parse(project.sceneLockJson || '{}');
  } catch { /* ignore */ }

  // 公共产品信息文本
  const productInfo = [
    `产品名：${project.productName}`,
    `品牌：${project.brandName}`,
    `平台：${project.platform}`,
    `画面比例：${project.aspectRatio}`,
    `详情页数量：${project.screenCount}`,
    `基础信息：${project.baseInfo}`,
    `核心卖点：${project.sellingPoints}`,
    `主视觉关键词：${project.visualKeywords}`,
    `产品尺寸：${project.productSize}`,
    `材质工艺：${project.materialCraft}`,
    `目标受众：${project.targetAudience}`,
  ].join('\n');

  const styleLockStr = project.styleLockJson || '无';
  const sceneLockStr = project.sceneLockJson || '无';
  const productIdentityStr = project.productIdentityJson || '无';

  // 工具函数
  const safeArr = (val: unknown): unknown[] => Array.isArray(val) ? val : [];
  const safeObj = (val: unknown): Record<string, unknown> =>
    (val && typeof val === 'object' && !Array.isArray(val)) ? val as Record<string, unknown> : {};
  const safeStr = (val: unknown, fallback = ''): string =>
    val != null ? String(val) : fallback;

  try {
    // ============================================================
    // Step 1: FABE 用户价值拆解 + 蓝海市场分析
    // ============================================================
    const fabePrompt = getCopyPlanPrompt('PHASE3A_FABE_ANALYSIS')
      .replace('{productInfo}', productInfo)
      .replace('{productIdentity}', productIdentityStr);

    const fabeResponse = await callVisionLLM(
      fabePrompt,
      '请从用户价值角度对产品进行 FABE 深度拆解，并分析蓝海市场机会',
      productImageInputs.length > 0 ? productImageInputs : undefined,
    );

    const fabeParsed = extractJSON(fabeResponse) as Record<string, unknown> | null;
    if (!fabeParsed) {
      return NextResponse.json({ error: 'FABE 分析格式解析失败，请重试' }, { status: 500 });
    }

    const fabeAnalysis = {
      summary: safeStr(fabeParsed.summary),
      coreValueProposition: safeStr(fabeParsed.coreValueProposition || fabeParsed.coreSellingPoint),
      targetEmotion: safeStr(fabeParsed.targetEmotion),
      highlights: safeArr(fabeParsed.highlights).map((h: unknown) => {
        const obj = safeObj(h);
        return {
          feature: safeStr(obj.feature),
          advantage: safeStr(obj.advantage),
          benefit: safeStr(obj.benefit),
          evidence: safeStr(obj.evidence),
          isCoreSellingPoint: obj.isCoreSellingPoint === true,
        } as FABEHighlight;
      }),
      blueOceanAnalysis: fabeParsed.blueOceanAnalysis
        ? safeObj(fabeParsed.blueOceanAnalysis)
        : undefined,
      productPositioning: safeStr(fabeParsed.productPositioning),
      recommendedCopyTone: safeStr(fabeParsed.recommendedCopyTone),
      userInsight: safeStr(fabeParsed.userInsight),
      // 兼容旧字段
      coreSellingPoint: safeStr(fabeParsed.coreValueProposition || fabeParsed.coreSellingPoint),
      features: safeArr(fabeParsed.highlights).map((h: unknown) => String(safeObj(h).feature || '')),
      advantages: safeArr(fabeParsed.highlights).map((h: unknown) => String(safeObj(h).advantage || '')),
      benefits: safeArr(fabeParsed.highlights).map((h: unknown) => String(safeObj(h).benefit || '')),
      evidence: safeArr(fabeParsed.highlights).map((h: unknown) => String(safeObj(h).evidence || '')),
    };

    const fabeJsonStr = JSON.stringify(fabeAnalysis, null, 2);

    // ============================================================
    // Step 2: 首屏文案生成
    // ============================================================
    const firstScreenPrompt = getCopyPlanPrompt('PHASE3B_FIRST_SCREEN')
      .replace('{productInfo}', productInfo)
      .replace('{fabeAnalysis}', fabeJsonStr)
      .replace('{styleLock}', styleLockStr)
      .replace('{sceneLock}', sceneLockStr);

    const firstScreenResponse = await callVisionLLM(
      firstScreenPrompt,
      '请从用户价值角度生成首屏文案方案',
      productImageInputs.length > 0 ? productImageInputs : undefined,
    );

    const firstScreenParsed = extractJSON(firstScreenResponse) as Record<string, unknown> | null;
    if (!firstScreenParsed) {
      return NextResponse.json({ error: '首屏文案格式解析失败，请重试' }, { status: 500 });
    }

    const firstScreenPlans: FirstScreenCopyPlan[] = safeArr(firstScreenParsed.plans).map((p: unknown) => {
      const obj = safeObj(p);
      return {
        headline: safeStr(obj.headline),
        subheadline: safeStr(obj.subheadline),
        bodyCopy: safeStr(obj.bodyCopy, undefined),
        bullets: safeArr(obj.bullets).map(String),
        tagline: safeStr(obj.tagline, undefined),
        visualDirection: safeStr(obj.visualDirection, undefined),
        visualStrategy: safeStr(obj.visualStrategy, undefined),
        sceneDescription: safeStr(obj.sceneDescription, undefined),
        planName: safeStr(obj.planName, undefined),
        targetSellingPoint: safeStr(obj.userValueFocus || obj.targetSellingPoint, undefined),
      };
    });

    // ============================================================
    // Step 3: 详情页文案生成（对应首屏文案方向，3套方案）
    // ============================================================
    const detailScreenCount = Math.max(1, project.screenCount - 2); // 减去首屏和主图
    const detailScreenPlans: DetailScreenCopyPlan[][] = [];

    // 为每个首屏方案生成对应的详情页文案
    for (let planIdx = 0; planIdx < firstScreenPlans.length; planIdx++) {
      const fsPlan = firstScreenPlans[planIdx];
      const firstScreenCopySummary = [
        `首屏主标题：${fsPlan.headline}`,
        `首屏副标题：${fsPlan.subheadline}`,
        fsPlan.bodyCopy ? `首屏正文：${fsPlan.bodyCopy}` : '',
        fsPlan.targetSellingPoint ? `聚焦的用户价值点：${fsPlan.targetSellingPoint}` : '',
        fsPlan.planName ? `方案名：${fsPlan.planName}` : '',
      ].filter(Boolean).join('\n');

      const detailScreenPrompt = getCopyPlanPrompt('PHASE3C_DETAIL_SCREEN')
        .replace('{productInfo}', productInfo)
        .replace('{fabeAnalysis}', fabeJsonStr)
        .replace('{firstScreenCopy}', firstScreenCopySummary)
        .replace('{screenCount}', String(detailScreenCount))
        .replace('{styleLock}', styleLockStr)
        .replace('{sceneLock}', sceneLockStr);

      try {
        const detailScreenResponse = await callVisionLLM(
          detailScreenPrompt,
          `请为对应首屏"${fsPlan.headline}"的详情页生成文案`,
          productImageInputs.length > 0 ? productImageInputs : undefined,
        );

        const detailParsed = extractJSON(detailScreenResponse) as Record<string, unknown> | null;
        if (detailParsed) {
          const planScreens = safeArr(detailParsed.screens).map((s: unknown) => {
            const obj = safeObj(s);
            return {
              title: safeStr(obj.title),
              headline: safeStr(obj.headline),
              subheadline: safeStr(obj.subheadline),
              bodyCopy: safeStr(obj.bodyCopy),
              bullets: safeArr(obj.bullets).map(String),
              visualStrategy: safeStr(obj.visualStrategy),
              screenRole: safeStr(obj.contentTheme, undefined),
              sceneHint: safeStr(obj.sceneHint),
              fabeLink: safeStr(obj.fabeLink, undefined),
              emotionGoal: safeStr(obj.emotionGoal, undefined),
              planName: `对应首屏方案${planIdx + 1}`,
            } as DetailScreenCopyPlan;
          });
          if (planScreens.length > 0) {
            detailScreenPlans.push(planScreens);
          }
        }
      } catch (detailErr) {
        console.error(`详情页方案${planIdx + 1}生成失败:`, detailErr);
      }
    }

    // 如果没有生成任何详情页方案，用首屏方案0再试一次
    if (detailScreenPlans.length === 0) {
      const fsPlan = firstScreenPlans[0];
      const fallbackCopy = fsPlan ? `首屏主标题：${fsPlan.headline}\n首屏副标题：${fsPlan.subheadline}` : '无首屏文案';
      const fallbackPrompt = getCopyPlanPrompt('PHASE3C_DETAIL_SCREEN')
        .replace('{productInfo}', productInfo)
        .replace('{fabeAnalysis}', fabeJsonStr)
        .replace('{firstScreenCopy}', fallbackCopy)
        .replace('{screenCount}', String(detailScreenCount))
        .replace('{styleLock}', styleLockStr)
        .replace('{sceneLock}', sceneLockStr);

      try {
        const fallbackResponse = await callVisionLLM(fallbackPrompt, '请为详情页生成文案');
        const fallbackParsed = extractJSON(fallbackResponse) as Record<string, unknown> | null;
        if (fallbackParsed) {
          const planScreens = safeArr(fallbackParsed.screens).map((s: unknown) => {
            const obj = safeObj(s);
            return {
              title: safeStr(obj.title),
              headline: safeStr(obj.headline),
              subheadline: safeStr(obj.subheadline),
              bodyCopy: safeStr(obj.bodyCopy),
              bullets: safeArr(obj.bullets).map(String),
              visualStrategy: safeStr(obj.visualStrategy),
              screenRole: safeStr(obj.contentTheme, undefined),
              sceneHint: safeStr(obj.sceneHint),
              planName: '默认方案',
            } as DetailScreenCopyPlan;
          });
          if (planScreens.length > 0) {
            detailScreenPlans.push(planScreens);
          }
        }
      } catch { /* ignore */ }
    }

    // ============================================================
    // Step 4: 主图文案生成（根据核心卖点数量自由决定方案数）
    // ============================================================
    const mainImagePrompt = getCopyPlanPrompt('PHASE3D_MAIN_IMAGE')
      .replace('{productInfo}', productInfo)
      .replace('{fabeAnalysis}', fabeJsonStr)
      .replace('{styleLock}', styleLockStr);

    const mainImageResponse = await callVisionLLM(
      mainImagePrompt,
      '请根据核心卖点生成主图文案方案',
      productImageInputs.length > 0 ? productImageInputs : undefined,
    );

    const mainImageParsed = extractJSON(mainImageResponse) as Record<string, unknown> | null;
    if (!mainImageParsed) {
      return NextResponse.json({ error: '主图文案格式解析失败，请重试' }, { status: 500 });
    }

    const mainImagePlans: MainImageCopyPlan[] = safeArr(mainImageParsed.plans).map((p: unknown) => {
      const obj = safeObj(p);
      return {
        mainTitle: safeStr(obj.mainTitle),
        subTitle: safeStr(obj.subTitle),
        visualSuggestion: safeStr(obj.visualSuggestion),
        bgColor: safeStr(obj.bgColor, undefined),
        textLayout: safeStr(obj.textLayout, undefined),
        targetSellingPoint: safeStr(obj.targetSellingPoint, undefined),
        whyUserWouldClick: safeStr(obj.whyUserWouldClick, undefined),
        planName: safeStr(obj.planName, undefined),
      };
    });

    // ============================================================
    // Step 5: 详情页整体风格参考（为整个详情页定调）
    // ============================================================
    const styleRefPrompt = getCopyPlanPrompt('PHASE3E_DETAIL_STYLE_REFS')
      .replace('{productInfo}', productInfo)
      .replace('{fabeAnalysis}', fabeJsonStr)
      .replace('{styleLock}', styleLockStr)
      .replace('{sceneLock}', sceneLockStr);

    const styleRefResponse = await callVisionLLM(
      styleRefPrompt,
      '请为详情页制定整体视觉定调方案',
      productImageInputs.length > 0 ? productImageInputs : undefined,
    );

    const styleRefParsed = extractJSON(styleRefResponse) as Record<string, unknown> | null;
    if (!styleRefParsed) {
      return NextResponse.json({ error: '风格参考格式解析失败，请重试' }, { status: 500 });
    }

    const detailStyleRefs: DetailStyleReference[] = safeArr(styleRefParsed.styleRefs).map((s: unknown) => {
      const obj = safeObj(s);
      const cp = safeObj(obj.colorPalette);
      const colorPaletteStr = typeof obj.colorPalette === 'string'
        ? safeStr(obj.colorPalette)
        : `背景:${safeStr(cp.background)} 主色:${safeStr(cp.primary)} 点缀:${safeStr(cp.accent)} 文案:${safeStr(cp.textColor)}`;

      return {
        styleName: safeStr(obj.styleName),
        styleDescription: safeStr(obj.styleDescription),
        productFitReason: safeStr(obj.productFitReason),
        scenarioFit: safeStr(obj.scenarioFit),
        sceneDetail: safeStr(obj.sceneDetail),
        colorPalette: colorPaletteStr,
        typographyDirection: safeStr(obj.typography),
        visualKeywords: Array.isArray(obj.visualKeywords) ? obj.visualKeywords as string[] : safeStr(obj.visualKeywords),
        atmosphere: safeStr(obj.atmosphere),
        textureDirection: safeStr(obj.textureDirection),
        lightingDirection: safeStr(obj.lightingDirection),
        imageGenerationGuidance: safeStr(obj.imageGenerationGuidance),
        negativePrompt: safeStr(obj.negativePrompt),
        // 兼容
        sceneDescription: safeStr(obj.sceneDetail),
        textureMaterial: safeStr(obj.textureDirection),
        propElements: '',
      } as DetailStyleReference;
    });

    // ============================================================
    // 组装 CopyPlan
    // ============================================================
    const copyPlan: CopyPlan = {
      fabeAnalysis,
      firstScreenPlans,
      detailStyleRefs,
      detailScreenPlans,
      mainImagePlans,
      selectedDetailStyleIndex: -1,
      selectedFirstScreen: 0,
      selectedDetailStyle: 0,
      selectedMainImage: 0,
    };

    // 保存文案规划到项目
    updateProject(id, {
      copyPlanJson: JSON.stringify(copyPlan),
      status: 'COPY_PLANNED',
      completedPhases: [...new Set([...project.completedPhases, 'COPY_PLANNED'])],
    });

    // 创建 screens 并填充文案（默认使用首屏方案0的详情页方案）
    const screens = ensureScreens(id, project.screenCount);
    const screenUpdates = screens.map((screen, idx) => {
      const update: Record<string, unknown> = { index: screen.index };

      if (idx === 0 && firstScreenPlans.length > 0) {
        // 首屏
        const plan = firstScreenPlans[0];
        update.screenType = 'FIRST_SCREEN';
        update.headline = plan.headline;
        update.subheadline = plan.subheadline;
        update.bodyCopy = plan.bodyCopy || '';
        update.bulletsJson = JSON.stringify(plan.bullets || []);
        update.visualStrategy = plan.visualDirection || plan.visualStrategy || '';
      } else if (idx === screens.length - 1 && mainImagePlans.length > 0) {
        // 主图（最后一屏）
        const plan = mainImagePlans[0];
        update.screenType = 'MAIN_IMAGE';
        update.headline = plan.mainTitle;
        update.subheadline = plan.subTitle;
        update.bodyCopy = '';
        update.bulletsJson = '[]';
        update.visualStrategy = plan.visualSuggestion;
      } else if (detailScreenPlans.length > 0) {
        // 详情页
        const planScreens = detailScreenPlans[0];
        if (planScreens && planScreens[idx - 1]) {
          const detailScreen = planScreens[idx - 1];
          update.screenType = 'DETAIL_SCREEN';
          update.headline = detailScreen.headline;
          update.subheadline = detailScreen.subheadline || '';
          update.bodyCopy = detailScreen.bodyCopy;
          update.bulletsJson = JSON.stringify(detailScreen.bullets);
          update.visualStrategy = detailScreen.visualStrategy;
        }
      }

      return update;
    });

    // 批量更新 screens
    for (const su of screenUpdates) {
      if (su.index !== undefined) {
        const screen = screens.find((s: { index: number }) => s.index === su.index);
        if (screen) {
          Object.assign(screen, su);
          delete su.index;
        }
      }
    }

    // 保存快照
    saveSnapshot(id, { type: 'COPY_PLAN', label: '文案规划完成' });

    return NextResponse.json({
      project: getProject(id),
      copyPlan,
    });
  } catch (err) {
    console.error('文案规划生成失败:', err);
    return NextResponse.json(
      { error: `文案规划生成失败: ${err instanceof Error ? err.message : '未知错误'}` },
      { status: 500 }
    );
  }
}
