import { NextRequest, NextResponse } from 'next/server';
import { getProject, ensureScreens, updateScreen, getAutoDesignSession, setAutoDesignSession, saveSnapshot } from '@/lib/store';
import type { CompetitorOverallStyle } from '@/lib/types';
import { generateImage } from '@/lib/llm';

// POST /api/projects/[id]/auto-design/generate — 并发批量生成图片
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
    const { analyses, overallStyle, customSize, productImagePaths } = body as {
      analyses: {
        screenIndex: number;
        imageGenerationPrompt: string;
      }[];
      overallStyle?: CompetitorOverallStyle;
      customSize?: { width: number; height: number };
      productImagePaths?: string[];
    };

    if (!analyses || analyses.length === 0) {
      return NextResponse.json({ error: '没有可生成的分析数据' }, { status: 400 });
    }

    // 确保有足够的 screens
    ensureScreens(id, analyses.length + 1);

    // 收集全部参考图（竞品/产品/模特/包装），全部传给 edits 图生图
    const session = getAutoDesignSession(id);
    const allRefImages: { path: string; filename: string; mimeType: string }[] = [];

    // 竞品图（必有 — 作为风格/排版参考）
    if (session?.competitorImages) {
      for (const p of session.competitorImages) {
        allRefImages.push({ path: p, filename: p.split('/').pop() || 'competitor.jpg', mimeType: 'image/jpeg' });
      }
    }

    // 产品图（用户上传的实物图）
    if (session?.productImages) {
      for (const p of session.productImages) {
        allRefImages.push({ path: p, filename: p.split('/').pop() || 'product.jpg', mimeType: 'image/jpeg' });
      }
    }

    // 模特图
    if (session?.modelImages) {
      for (const p of session.modelImages) {
        allRefImages.push({ path: p, filename: p.split('/').pop() || 'model.jpg', mimeType: 'image/jpeg' });
      }
    }

    // 包装图
    if (session?.packagingImages) {
      for (const p of session.packagingImages) {
        allRefImages.push({ path: p, filename: p.split('/').pop() || 'packaging.jpg', mimeType: 'image/jpeg' });
      }
    }

    console.log(`[auto-design generate] total ref images: ${allRefImages.length} (competitor: ${session?.competitorImages?.length || 0}, product: ${session?.productImages?.length || 0}, model: ${session?.modelImages?.length || 0}, packaging: ${session?.packagingImages?.length || 0})`);

    // 不限制5张，按实际 analyses 数量生成
    const batch = analyses;

    // 构建风格约束前缀（参照竞品详情页风格）
    const stylePrefix = overallStyle ? [
      `【风格参考 — 参照竞品详情页】`,
      `整体风格：${overallStyle.styleName || ''}`,
      `色调：${overallStyle.colorTone}`,
      `配色方案：${overallStyle.colorPalette}`,
      `视觉风格：${overallStyle.visualStyle}`,
      `排版特征：${overallStyle.typographyStyle}`,
      `氛围：${overallStyle.atmosphere}`,
      `光影特征：${overallStyle.lighting}`,
      `质感方向：${overallStyle.texture}`,
      overallStyle.compositionPrinciple ? `构图原则：${overallStyle.compositionPrinciple}` : '',
      ``,
    ].filter(Boolean).join('\n') + '\n' : '';

    const fullPrefix = stylePrefix;

    // 使用 Promise.allSettled 并发生成所有图
    const generateOne = async (analysis: { screenIndex: number; imageGenerationPrompt: string }) => {
      // 将产品引用 + overallStyle 注入每张图的提示词
      const prompt = fullPrefix + analysis.imageGenerationPrompt;
      const screenIndex = analysis.screenIndex;

      // 更新 screen 的 cleanPrompt
      updateScreen(id, screenIndex, {
        cleanPrompt: prompt,
      });

      // 只生成文案版（自动化设计不需要无文案版）
      const resultWithText = await generateImage(
        prompt,
        '',
        project.aspectRatio,
        allRefImages.length > 0 ? allRefImages : undefined,
        screenIndex === 1 ? 'FIRST_SCREEN' : 'DETAIL_SCREEN',
        customSize,
      );

      // 更新 screen
      updateScreen(id, screenIndex, {
        status: 'IMAGE_READY',
        cleanImagePath: resultWithText.imageUrl,
        finalImagePath: resultWithText.imageUrl,
      });

      return { screenIndex, success: true as const, imageUrl: resultWithText.imageUrl };
    };

    // 并发执行所有生成任务
    const settled = await Promise.allSettled(batch.map(generateOne));

    const results = settled.map((r, i) => {
      if (r.status === 'fulfilled') {
        return r.value;
      }
      return {
        screenIndex: batch[i].screenIndex,
        success: false as const,
        error: r.reason instanceof Error ? r.reason.message : '生成失败',
      };
    });

    const successCount = results.filter(r => r.success).length;

    // 记录快照
    saveSnapshot(id, { type: 'GENERATE', label: `自动化设计-批量生成 ${successCount}/${batch.length} 张` });

    // 更新 session
    if (session) {
      const successIndices = results.filter(r => r.success).map(r => r.screenIndex);
      const existingIndices = session.generatedScreenIndices || [];
      const mergedIndices = [...new Set([...existingIndices, ...successIndices])];
      setAutoDesignSession(id, {
        ...session,
        status: 'GENERATING',
        generatedBatch: (session.generatedBatch || 0) + 1,
        generatedScreenIndices: mergedIndices,
        updatedAt: new Date().toISOString(),
      });
    }

    return NextResponse.json({
      results,
      summary: `成功生成 ${successCount}/${batch.length} 张图`,
    });
  } catch (error) {
    console.error('Auto-design batch generate failed:', error);
    return NextResponse.json({ error: '批量生成失败' }, { status: 500 });
  }
}

// PATCH /api/projects/[id]/auto-design/generate — 单屏重新生成
export async function PATCH(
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
    const { screenIndex, prompt, overallStyle, customSize, productImagePaths, customReferencePath, instruction } = body as {
      screenIndex: number;
      prompt: string;
      overallStyle?: CompetitorOverallStyle;
      customSize?: { width: number; height: number };
      productImagePaths?: string[];
      customReferencePath?: string;
      instruction?: string;
    };

    if (!screenIndex || !prompt) {
      return NextResponse.json({ error: '缺少 screenIndex 或 prompt' }, { status: 400 });
    }

    // 注入 overallStyle 约束
    const stylePrefix = overallStyle ? [
      `【整体风格约束-必须严格遵循】`,
      `色调：${overallStyle.colorTone}`,
      `配色方案：${overallStyle.colorPalette}`,
      `视觉风格：${overallStyle.visualStyle}`,
      `排版特征：${overallStyle.typographyStyle}`,
      `氛围：${overallStyle.atmosphere}`,
      `光影特征：${overallStyle.lighting}`,
      `质感方向：${overallStyle.texture}`,
      overallStyle.compositionPrinciple ? `构图原则：${overallStyle.compositionPrinciple}` : '',
      `以上风格约束是竞品详情页的视觉DNA，所有生成的图片必须严格遵循。`,
      ``,
    ].filter(Boolean).join('\n') + '\n' : '';


    let finalPrompt = stylePrefix + prompt;
    // 如果有修改意见，追加到 prompt
    if (instruction && instruction.trim()) {
      finalPrompt = `${finalPrompt}\n\n【用户修改意见 — 必须执行】${instruction.trim()}。请在保持整体风格和排版的基础上，针对以上修改意见调整图片内容。`;
    }

    // 收集全部参考图（同批量生成逻辑）
    const session = getAutoDesignSession(id);
    const patchRefImages: { path: string; filename: string; mimeType: string }[] = [];
    if (session?.competitorImages) {
      for (const p of session.competitorImages) {
        patchRefImages.push({ path: p, filename: p.split('/').pop() || 'c.jpg', mimeType: 'image/jpeg' });
      }
    }
    if (session?.productImages) {
      for (const p of session.productImages) {
        patchRefImages.push({ path: p, filename: p.split('/').pop() || 'p.jpg', mimeType: 'image/jpeg' });
      }
    }
    if (session?.modelImages) {
      for (const p of session.modelImages) {
        patchRefImages.push({ path: p, filename: p.split('/').pop() || 'm.jpg', mimeType: 'image/jpeg' });
      }
    }
    if (session?.packagingImages) {
      for (const p of session.packagingImages) {
        patchRefImages.push({ path: p, filename: p.split('/').pop() || 'pk.jpg', mimeType: 'image/jpeg' });
      }
    }
    // 自定义参考图
    if (customReferencePath) {
      patchRefImages.push({ path: customReferencePath, filename: customReferencePath.split('/').pop() || 'ref.jpg', mimeType: 'image/jpeg' });
    }

    updateScreen(id, screenIndex, { cleanPrompt: finalPrompt });

    const result = await generateImage(
      finalPrompt,
      '',
      project.aspectRatio,
      patchRefImages.length > 0 ? patchRefImages : undefined,
      screenIndex === 1 ? 'FIRST_SCREEN' : 'DETAIL_SCREEN',
      customSize,
    );

    updateScreen(id, screenIndex, {
      status: 'IMAGE_READY',
      cleanImagePath: result.imageUrl,
      finalImagePath: result.imageUrl,
    });

    // 记录快照
    saveSnapshot(id, { type: 'GENERATE', label: `自动化设计-第${screenIndex}屏重新生成` });

    return NextResponse.json({ success: true, imageUrl: result.imageUrl });
  } catch (error) {
    console.error('Auto-design single regenerate failed:', error);
    return NextResponse.json({ error: '单屏重新生成失败' }, { status: 500 });
  }
}
