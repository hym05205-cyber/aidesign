import { NextRequest, NextResponse } from 'next/server';
import { getProject, updateProject, getAssets, saveSnapshot } from '@/lib/store';
import { callLLM, callVisionLLM, extractJSON } from '@/lib/llm';
import { PHASE1_SYSTEM_PROMPT } from '@/lib/prompts';

// POST /api/projects/[id]/analyze — Phase 1: 产品分析（使用视觉模型读取产品图）
export async function POST(
  _request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;
  const project = getProject(id);
  if (!project) {
    return NextResponse.json({ error: '项目不存在' }, { status: 404 });
  }

  try {
    // 收集用户输入的产品信息
    const userInfo = [
      `产品名: ${project.productName}`,
      project.brandName ? `品牌: ${project.brandName}` : '',
      project.baseInfo ? `基础信息: ${project.baseInfo}` : '',
      project.visualKeywords ? `主视觉关键词: ${project.visualKeywords}` : '',
      project.productSize ? `产品尺寸总结: ${project.productSize}` : '',
      project.materialCraft ? `材质工艺: ${project.materialCraft}` : '',
      project.targetAudience ? `目标受众: ${project.targetAudience}` : '',
      `核心卖点: ${project.sellingPoints}`,
      `目标平台: ${project.platform}`,
      `详情页数量: ${project.screenCount}屏`,
    ].filter(Boolean).join('\n');

    // 获取产品参考图
    const assets = getAssets(id);
    const productImages = assets
      .filter(a => ['PRODUCT_VIEW', 'DETAIL', 'PACKAGING'].includes(a.type))
      .map(a => ({ url: a.path, mimeType: a.mimeType }));

    // 优先使用视觉模型（支持图片输入），视觉模型不可用时自动降级到纯文本模型
    let result: string;
    if (productImages.length > 0) {
      result = await callVisionLLM(PHASE1_SYSTEM_PROMPT, userInfo, productImages);
    } else {
      result = await callLLM(PHASE1_SYSTEM_PROMPT, userInfo);
    }

    const identity = extractJSON(result);

    const updated = updateProject(id, {
      productIdentityJson: JSON.stringify(identity),
      status: 'IDENTITY_ANALYZED',
      completedPhases: [...new Set([...project.completedPhases, 'IDENTITY_ANALYZED'])],
    });

    // 保存快照
    saveSnapshot(id, { type: 'ANALYZE', label: '产品分析完成' });

    return NextResponse.json({ project: updated, identity });
  } catch (error) {
    console.error('Product analysis failed:', error);
    return NextResponse.json({ error: '产品分析失败' }, { status: 500 });
  }
}
