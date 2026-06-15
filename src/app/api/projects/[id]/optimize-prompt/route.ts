import { NextRequest, NextResponse } from 'next/server';
import { getProject } from '@/lib/store';
import { callLLM, extractJSON } from '@/lib/llm';
import { PROMPT_OPTIMIZE_SYSTEM_PROMPT } from '@/lib/prompts';

// POST /api/projects/[id]/optimize-prompt — AI 优化提示词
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
    const { prompt } = body;

    if (!prompt) {
      return NextResponse.json({ error: '提示词为空' }, { status: 400 });
    }

    const result = await callLLM(PROMPT_OPTIMIZE_SYSTEM_PROMPT, prompt);
    const optimized = extractJSON(result) as {
      optimizedPrompt?: string;
      optimizedNegativePrompt?: string;
      changes?: string[];
    };

    return NextResponse.json({
      optimizedPrompt: optimized.optimizedPrompt || prompt,
      optimizedNegativePrompt: optimized.optimizedNegativePrompt || '',
      changes: optimized.changes || [],
    });
  } catch (error) {
    console.error('Prompt optimization failed:', error);
    return NextResponse.json({ error: '提示词优化失败' }, { status: 500 });
  }
}
