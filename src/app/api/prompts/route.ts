import { NextResponse } from 'next/server';
import { getAllCopyPlanPrompts, clearPromptCache } from '@/lib/prompt-loader';
import fs from 'fs';
import path from 'path';

const PROMPTS_FILE = path.join(process.cwd(), 'src', 'lib', 'prompts-custom.json');

const PROMPT_META = [
  { key: 'PHASE3A_FABE_ANALYSIS' as const, label: 'FABE 用户价值拆解', phase: '3a' },
  { key: 'PHASE3B_FIRST_SCREEN' as const, label: '首屏文案生成', phase: '3b' },
  { key: 'PHASE3C_DETAIL_SCREEN' as const, label: '详情页文案生成', phase: '3c' },
  { key: 'PHASE3D_MAIN_IMAGE' as const, label: '主图文案生成', phase: '3d' },
  { key: 'PHASE3E_DETAIL_STYLE_REFS' as const, label: '详情页风格参考', phase: '3e' },
];

// GET: 获取所有文案提示词
export async function GET() {
  try {
    const all = getAllCopyPlanPrompts();
    const prompts = PROMPT_META.map(({ key, label, phase }) => ({
      key,
      label,
      phase,
      content: all[key].content,
      isCustom: all[key].isCustom,
    }));
    return NextResponse.json({ prompts });
  } catch (err) {
    return NextResponse.json({ error: '读取提示词失败: ' + (err instanceof Error ? err.message : String(err)) }, { status: 500 });
  }
}

// PUT: 批量更新文案提示词
export async function PUT(request: Request) {
  try {
    const body = await request.json() as { prompts: { key: string; content: string }[] };
    const all = getAllCopyPlanPrompts();

    // 读取现有自定义
    let custom: Record<string, string> = {};
    try {
      if (fs.existsSync(PROMPTS_FILE)) {
        custom = JSON.parse(fs.readFileSync(PROMPTS_FILE, 'utf-8'));
      }
    } catch { /* ignore */ }

    const validKeys = new Set(PROMPT_META.map(m => m.key));
    for (const { key, content } of body.prompts) {
      if (!validKeys.has(key as typeof PROMPT_META[number]['key'])) continue;
      // 如果内容和默认一样，则删除自定义（恢复默认）
      if (content.trim() === all[key as typeof PROMPT_META[number]['key']].content.trim() && !all[key as typeof PROMPT_META[number]['key']].isCustom) {
        delete custom[key];
      } else {
        custom[key] = content;
      }
    }

    fs.writeFileSync(PROMPTS_FILE, JSON.stringify(custom, null, 2), 'utf-8');
    clearPromptCache();

    const updated = getAllCopyPlanPrompts();
    const prompts = PROMPT_META.map(({ key, label, phase }) => ({
      key,
      label,
      phase,
      content: updated[key].content,
      isCustom: updated[key].isCustom,
    }));

    return NextResponse.json({ prompts, message: '提示词已更新' });
  } catch (err) {
    return NextResponse.json({ error: '更新提示词失败: ' + (err instanceof Error ? err.message : String(err)) }, { status: 500 });
  }
}

// DELETE: 恢复某个提示词为默认
export async function DELETE(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const key = searchParams.get('key');
    const validKeys = new Set(PROMPT_META.map(m => m.key));
    if (!key || !validKeys.has(key as typeof PROMPT_META[number]['key'])) {
      return NextResponse.json({ error: '无效的提示词 key' }, { status: 400 });
    }

    let custom: Record<string, string> = {};
    try {
      if (fs.existsSync(PROMPTS_FILE)) {
        custom = JSON.parse(fs.readFileSync(PROMPTS_FILE, 'utf-8'));
      }
    } catch { /* ignore */ }

    if (custom[key]) {
      delete custom[key];
      fs.writeFileSync(PROMPTS_FILE, JSON.stringify(custom, null, 2), 'utf-8');
      clearPromptCache();
    }

    const updated = getAllCopyPlanPrompts();
    const meta = PROMPT_META.find(m => m.key === key)!;
    return NextResponse.json({
      key,
      label: meta.label,
      content: updated[key as typeof PROMPT_META[number]['key']].content,
      isCustom: false,
      message: '已恢复为默认提示词',
    });
  } catch (err) {
    return NextResponse.json({ error: '恢复默认失败: ' + (err instanceof Error ? err.message : String(err)) }, { status: 500 });
  }
}
