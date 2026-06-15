import { NextRequest, NextResponse } from 'next/server';
import { getProject, updateProject } from '@/lib/store';
import { callLLM } from '@/lib/llm';
import type { CopyPlan } from '@/lib/types';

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
  const { key, suggestion, currentPlan } = body as {
    key: string;
    suggestion: string;
    currentPlan: CopyPlan;
  };

  if (!key || !suggestion || !currentPlan) {
    return NextResponse.json({ error: '缺少参数' }, { status: 400 });
  }

  // 根据不同的 key 构建不同的修改 prompt
  let targetDescription = '';
  let modifyPrompt = '';

  if (key.startsWith('first-')) {
    const idx = parseInt(key.split('-')[1]);
    const plan = currentPlan.firstScreenPlans[idx];
    if (!plan) return NextResponse.json({ error: '方案不存在' }, { status: 400 });
    targetDescription = `首屏文案方案${String.fromCharCode(65 + idx)}：\n标题：${plan.headline}\n副标题：${plan.subheadline}\n视觉方向：${plan.visualDirection}`;
    modifyPrompt = `请只修改上述首屏文案方案，根据用户的修改意见调整。保持 JSON 格式：{"headline":"...","subheadline":"...","visualDirection":"..."}`;
  } else if (key.startsWith('style-')) {
    const idx = parseInt(key.split('-')[1]);
    const style = currentPlan.detailStyleRefs?.[idx];
    if (!style) return NextResponse.json({ error: '风格不存在' }, { status: 400 });
    targetDescription = `详情页风格参考${idx + 1}：\n风格名：${style.styleName}\n描述：${style.styleDescription}\n配色：${style.colorPalette}\n排版：${style.typographyDirection}\n视觉关键词：${style.visualKeywords}`;
    modifyPrompt = `请只修改上述风格参考，根据用户的修改意见调整。保持 JSON 格式：{"styleName":"...","styleDescription":"...","colorPalette":"...","typographyDirection":"...","visualKeywords":"..."}`;
  } else if (key.startsWith('detail-plan-')) {
    const idx = parseInt(key.split('-')[2]);
    const planScreens = currentPlan.detailScreenPlans[idx];
    if (!planScreens) return NextResponse.json({ error: '方案不存在' }, { status: 400 });
    targetDescription = `详情页文案方案（所有屏幕）：\n${planScreens.map((s, i) => `屏${i + 2}: ${s.title} | ${s.headline} | ${s.bodyCopy}`).join('\n')}`;
    modifyPrompt = `请只修改上述详情页文案方案，根据用户的修改意见调整。保持 JSON 数组格式，每个元素包含：title, headline, subheadline, bodyCopy, bullets(数组), visualStrategy`;
  } else if (key.startsWith('detail-screen-')) {
    const parts = key.split('-');
    const planIdx = parseInt(parts[2]);
    const screenIdx = parseInt(parts[3]);
    const screen = currentPlan.detailScreenPlans[planIdx]?.[screenIdx];
    if (!screen) return NextResponse.json({ error: '屏幕不存在' }, { status: 400 });
    targetDescription = `详情页第${screenIdx + 2}屏文案：\n标题：${screen.title}\n主标题：${screen.headline}\n正文：${screen.bodyCopy}\n要点：${screen.bullets.join('、')}\n视觉策略：${screen.visualStrategy}`;
    modifyPrompt = `请只修改这一屏的文案，根据用户的修改意见调整。保持 JSON 格式：{"title":"...","headline":"...","subheadline":"...","bodyCopy":"...","bullets":["..."],"visualStrategy":"..."}`;
  } else if (key.startsWith('main-')) {
    const idx = parseInt(key.split('-')[1]);
    const plan = currentPlan.mainImagePlans[idx];
    if (!plan) return NextResponse.json({ error: '方案不存在' }, { status: 400 });
    targetDescription = `主图文案参考${idx + 1}：\n主标题：${plan.mainTitle}\n副标题：${plan.subTitle}\n视觉建议：${plan.visualSuggestion}`;
    modifyPrompt = `请只修改上述主图文案，根据用户的修改意见调整。保持 JSON 格式：{"mainTitle":"...","subTitle":"...","visualSuggestion":"..."}`;
  } else {
    return NextResponse.json({ error: '无效的修改目标' }, { status: 400 });
  }

  const systemPrompt = `你是一个专业的电商文案修改助手。用户会给你一段当前文案和修改意见，你只需要修改指定部分，不要改动其他内容。

${targetDescription}

用户修改意见：${suggestion}

${modifyPrompt}

只输出 JSON，不要任何其他文字。`;

  try {
    const llmResponse = await callLLM(systemPrompt, '你是一个专业的电商文案修改助手，只输出 JSON 格式。');
    
    // 解析 LLM 返回的 JSON
    let parsed: Record<string, unknown>;
    try {
      // 尝试提取 JSON
      const jsonMatch = llmResponse.match(/\{[\s\S]*\}/);
      if (jsonMatch) {
        parsed = JSON.parse(jsonMatch[0]);
      } else {
        throw new Error('无法解析 JSON');
      }
    } catch {
      return NextResponse.json({ error: 'AI 返回格式异常，请重试' }, { status: 500 });
    }

    // 将修改写回 copyPlan
    const updatedPlan = { ...currentPlan };

    if (key.startsWith('first-')) {
      const idx = parseInt(key.split('-')[1]);
      updatedPlan.firstScreenPlans[idx] = {
        ...updatedPlan.firstScreenPlans[idx],
        headline: (parsed.headline as string) || updatedPlan.firstScreenPlans[idx].headline,
        subheadline: (parsed.subheadline as string) || updatedPlan.firstScreenPlans[idx].subheadline,
        visualDirection: (parsed.visualDirection as string) || updatedPlan.firstScreenPlans[idx].visualDirection,
      };
    } else if (key.startsWith('style-')) {
      const idx = parseInt(key.split('-')[1]);
      if (updatedPlan.detailStyleRefs?.[idx]) {
        updatedPlan.detailStyleRefs[idx] = {
          ...updatedPlan.detailStyleRefs[idx],
          styleName: (parsed.styleName as string) || updatedPlan.detailStyleRefs[idx].styleName,
          styleDescription: (parsed.styleDescription as string) || updatedPlan.detailStyleRefs[idx].styleDescription,
          colorPalette: (parsed.colorPalette as string) || updatedPlan.detailStyleRefs[idx].colorPalette,
          typographyDirection: (parsed.typographyDirection as string) || updatedPlan.detailStyleRefs[idx].typographyDirection,
          visualKeywords: (parsed.visualKeywords as string) || updatedPlan.detailStyleRefs[idx].visualKeywords,
        };
      }
    } else if (key.startsWith('detail-plan-')) {
      const idx = parseInt(key.split('-')[2]);
      // parsed 可能是数组
      if (Array.isArray(parsed)) {
        updatedPlan.detailScreenPlans[idx] = parsed.map((s: Record<string, unknown>, i: number) => ({
          ...updatedPlan.detailScreenPlans[idx][i],
          title: (s.title as string) || updatedPlan.detailScreenPlans[idx][i].title,
          headline: (s.headline as string) || updatedPlan.detailScreenPlans[idx][i].headline,
          subheadline: (s.subheadline as string) || '',
          bodyCopy: (s.bodyCopy as string) || updatedPlan.detailScreenPlans[idx][i].bodyCopy,
          bullets: Array.isArray(s.bullets) ? (s.bullets as string[]) : updatedPlan.detailScreenPlans[idx][i].bullets,
          visualStrategy: (s.visualStrategy as string) || updatedPlan.detailScreenPlans[idx][i].visualStrategy,
          planName: updatedPlan.detailScreenPlans[idx][i].planName,
        }));
      }
    } else if (key.startsWith('detail-screen-')) {
      const parts = key.split('-');
      const planIdx = parseInt(parts[2]);
      const screenIdx = parseInt(parts[3]);
      updatedPlan.detailScreenPlans[planIdx][screenIdx] = {
        ...updatedPlan.detailScreenPlans[planIdx][screenIdx],
        title: (parsed.title as string) || updatedPlan.detailScreenPlans[planIdx][screenIdx].title,
        headline: (parsed.headline as string) || updatedPlan.detailScreenPlans[planIdx][screenIdx].headline,
        subheadline: (parsed.subheadline as string) || '',
        bodyCopy: (parsed.bodyCopy as string) || updatedPlan.detailScreenPlans[planIdx][screenIdx].bodyCopy,
        bullets: Array.isArray(parsed.bullets) ? (parsed.bullets as string[]) : updatedPlan.detailScreenPlans[planIdx][screenIdx].bullets,
        visualStrategy: (parsed.visualStrategy as string) || updatedPlan.detailScreenPlans[planIdx][screenIdx].visualStrategy,
      };
    } else if (key.startsWith('main-')) {
      const idx = parseInt(key.split('-')[1]);
      updatedPlan.mainImagePlans[idx] = {
        ...updatedPlan.mainImagePlans[idx],
        mainTitle: (parsed.mainTitle as string) || updatedPlan.mainImagePlans[idx].mainTitle,
        subTitle: (parsed.subTitle as string) || updatedPlan.mainImagePlans[idx].subTitle,
        visualSuggestion: (parsed.visualSuggestion as string) || updatedPlan.mainImagePlans[idx].visualSuggestion,
      };
    }

    // 保存到项目
    updateProject(id, { copyPlanJson: JSON.stringify(updatedPlan) });

    return NextResponse.json({ copyPlan: updatedPlan });
  } catch (error) {
    console.error('Partial edit error:', error);
    return NextResponse.json({ error: 'AI 修改失败，请重试' }, { status: 500 });
  }
}
