import { NextRequest, NextResponse } from 'next/server';
import { getProject, updateProject } from '@/lib/store';
import { callLLM, extractJSON } from '@/lib/llm';
import { PHASE2_SYSTEM_PROMPT } from '@/lib/prompts';
import { getTemplateById } from '@/lib/templates';

// POST /api/projects/[id]/style-scene — Phase 2: 风格与场景
export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;
  const project = getProject(id);
  if (!project) {
    return NextResponse.json({ error: '项目不存在' }, { status: 404 });
  }

  if (!project.productIdentityJson) {
    return NextResponse.json({ error: '请先完成产品分析' }, { status: 400 });
  }

  let templateId = project.currentTemplateId;
  try {
    const body = await request.json();
    if (body.templateId) templateId = body.templateId;
  } catch { /* no body or invalid JSON */ }

  try {
    const template = templateId ? getTemplateById(templateId) : null;
    const templateInfo = template
      ? `模板名: ${template.name}\n描述: ${template.description}\n质感风格: ${template.textureStyle}\n氛围: ${template.atmosphere}\n正面提示词: ${template.positivePrompt}\n文案指引: ${template.copyGuide}`
      : '未选择模板';

    const systemPrompt = PHASE2_SYSTEM_PROMPT
      .replace('{productIdentity}', project.productIdentityJson)
      .replace('{templateInfo}', templateInfo)
      .replace('{platform}', project.platform)
      .replace('{aspectRatio}', project.aspectRatio);

    const result = await callLLM(systemPrompt, `请根据以上信息制定视觉风格和场景方案。`);
    const styleScene = extractJSON(result) as Record<string, unknown>;

    const updated = updateProject(id, {
      currentTemplateId: templateId || project.currentTemplateId,
      styleLockJson: JSON.stringify((styleScene as Record<string, unknown>).styleLock || styleScene),
      sceneLockJson: JSON.stringify((styleScene as Record<string, unknown>).sceneLock || {}),
      status: 'STYLE_LOCKED',
      completedPhases: [...new Set([...project.completedPhases, 'STYLE_LOCKED'])],
    });

    return NextResponse.json({ project: updated, styleScene });
  } catch (error) {
    console.error('Style scene generation failed:', error);
    return NextResponse.json({ error: '风格场景生成失败' }, { status: 500 });
  }
}
