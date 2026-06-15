import { NextRequest, NextResponse } from 'next/server';
import { getProject, setAutoDesignSession, getAutoDesignSession, saveSnapshot } from '@/lib/store';
import { callVisionLLM } from '@/lib/llm';
import type { AutoDesignSession, CompetitorScreenAnalysis, CompetitorOverallStyle } from '@/lib/types';
import { readFileSync, existsSync } from 'fs';
import { join } from 'path';

/** 读取产品信息文件内容，支持 .txt .md .docx .xlsx .pptx */
async function readProductInfoFile(filePath: string): Promise<string | null> {
  try {
    const absPath = join(process.cwd(), 'public', filePath);
    if (!existsSync(absPath)) return null;

    const ext = filePath.split('.').pop()?.toLowerCase() || '';

    // 纯文本文件
    if (ext === 'txt' || ext === 'md' || ext === 'text') {
      const content = readFileSync(absPath, 'utf-8');
      return content.slice(0, 8000);
    }

    // Word 文档 (.docx)
    if (ext === 'docx') {
      const mammoth = await import('mammoth');
      const buffer = readFileSync(absPath);
      const result = await mammoth.extractRawText({ buffer });
      return result.value.slice(0, 8000);
    }

    // Excel 表格 (.xlsx / .xls)
    if (ext === 'xlsx' || ext === 'xls') {
      const XLSX = await import('xlsx');
      const workbook = XLSX.readFile(absPath);
      const sheets = workbook.SheetNames.map((name: string) => {
        const sheet = workbook.Sheets[name];
        const csv = XLSX.utils.sheet_to_csv(sheet);
        return `【${name}】\n${csv}`;
      });
      return sheets.join('\n\n').slice(0, 8000);
    }

    // PowerPoint (.pptx) — pptx 是 ZIP 压缩的 XML，直接从 buffer 中提取文字
    if (ext === 'pptx') {
      const buffer = readFileSync(absPath);
      // pptx 内容主要是 UTF-8/ASCII，直接扫描 buffer 中的 <a:t> 标签提取文本
      const raw = buffer.toString('utf-8');
      const texts = raw.match(/<a:t[^>]*>([^<]*)<\/a:t>/g) || [];
      const allText = texts.map(t => t.replace(/<\/?a:t[^>]*>/g, '')).join(' ');
      return allText.slice(0, 8000) || '(PPT 文件中未找到文本内容)';
    }

    // 其他格式尝试当文本读
    const content = readFileSync(absPath, 'utf-8');
    return content.slice(0, 8000);
  } catch (e) {
    console.error('readProductInfoFile error:', e);
    return null;
  }
}

// GET — 恢复持久化的 session
export async function GET(
  _req: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  const { id } = await params;
  const session = getAutoDesignSession(id);
  return NextResponse.json({ session: session || null });
}

const AUTO_ANALYZE_PROMPT = `你是一位资深电商视觉设计师。用户将上传竞品的详情页截图，你需要深度拆解竞品的视觉设计体系，并以此为参考，为用户的产品生成整套详情页方案。

请按以下结构输出 JSON：
{
  "productInfo": {
    "productName": "从竞品图中识别出的产品名称",
    "category": "产品类目",
    "coreSellingPoints": ["卖点1", "卖点2", "卖点3"]
  },
  "overallStyle": {
    "styleName": "整体风格命名（如：轻奢极简风/科技冷调风/暖木自然风）",
    "colorTone": "色调方向（冷调/暖调/中性调，以及色调的情感指向），30-50字",
    "colorPalette": "整体配色体系描述（主色、辅色、强调色的色值或色名，以及配色的逻辑关系），80-120字",
    "visualStyle": "视觉语言体系（图形元素、装饰线、图标风格、视觉风格特征），50-80字",
    "typographyStyle": "字体排版风格（标题字重、正文字体感、字号层级关系），50-80字",
    "atmosphere": "整体氛围感描述（光感、质感、空间感、情绪基调），50-80字",
    "lighting": "灯光特征（自然光/棚拍光/氛围光/轮廓光等），30-50字",
    "texture": "质感方向（磨砂/光泽/哑光/金属/布艺等），30-50字",
    "compositionPrinciple": "整体构图原则（网格系统、留白比例、图文占比、信息层级），80-120字"
  },
  "analyses": [
    {
      "screenIndex": 1,
      "screenRole": "该屏的角色（首屏/卖点展示/参数说明/场景展示/信任背书等）",
      "layoutDescription": "该屏的排版布局描述（参照竞品排版方式，说明构图、图文位置关系、视觉重心），80-120字",
      "copyText": "该屏的文案内容（标题、副标题、卖点文字、说明文字，需替换为用户产品的文案），100-150字",
      "visualStyle": "该屏的视觉风格（与整体风格的关系+该屏特有的视觉处理），50-80字",
      "colorPalette": "该屏的具体配色方案（背景色、主色、强调色、文字色），30-50字",
      "compositionDetail": "构图细节（产品位置、视觉元素位置、文字区域、留白区域），60-100字",
      "imageGenerationPrompt": "用于AI生图的中文提示词，描述该屏的画面内容：场景环境、光线氛围、构图布局（产品/文字/装饰元素的位置关系）、配色方案、整体风格。按竞品该屏的视觉节奏来写。200-300字"
    }
  ]
}

核心要求：
1. 【参照竞品风格】以竞品详情页的排版风格为参考，仿照其视觉体系（配色/色调/排版/字体/质感/灯光/氛围）生成用户产品的详情页，保持整体风格统一。
2. 【逐屏拆解】每一屏参照竞品对应屏的排版逻辑和视觉节奏，替换为用户产品的内容。首屏、卖点展示、场景展示、参数说明各屏各有侧重。
3. 【文案替换】竞品的文案替换为用户产品的文案，但文案的排版方式、字号层级、位置参照竞品。
4. 【生图提示词】imageGenerationPrompt 用中文写，描述该屏的场景/光线/构图/配色/文案排版。200-300字。
5. 先从竞品图中识别产品信息，再逐屏拆解
6. screenIndex 从1开始（1=首屏）
7. 所有内容必须用中文
8. 只输出JSON，不要输出其他内容`;

// POST /api/projects/[id]/auto-design/analyze — 竞品拆解（不依赖上传资料）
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
    const { competitorImages, productImages, modelImages, packagingImages, detailPageCount, productName, sellingPoints, productInfoFilePath } = body as {
      competitorImages: string[];
      productImages?: string[];
      modelImages?: string[];
      packagingImages?: string[];
      detailPageCount?: number;
      productName?: string;
      sellingPoints?: string;
      productInfoFilePath?: string;
    };

    if (!competitorImages || competitorImages.length === 0) {
      return NextResponse.json({ error: '请上传竞品图' }, { status: 400 });
    }

    const pageCount = detailPageCount || 5;

    // 读取产品信息文件内容
    const fileContent = productInfoFilePath ? await readProductInfoFile(productInfoFilePath) : null;

    // 构建上下文：融合文件内容 + 用户输入 + 项目已有信息
    const name = productName || project.productName || '';
    const points = sellingPoints || project.sellingPoints || '';

    const productContextParts: string[] = [];

    if (name) {
      productContextParts.push(`产品名称：${name}`);
    }
    if (project.brandName) {
      productContextParts.push(`品牌：${project.brandName}`);
    }
    if (points) {
      productContextParts.push(`核心卖点：${points}`);
    }
    if (fileContent) {
      productContextParts.push(`\n【产品信息文件内容】\n${fileContent}`);
    }
    productContextParts.push(`\n需要生成的详情页屏数：${pageCount}屏（1个首屏 + ${pageCount - 1}个详情页屏）`);

    if (!name && !points && !fileContent) {
      productContextParts.push('请从竞品图中识别产品信息，并仿照竞品的排版和风格，为用户的产品生成详情页。');
    }

    const productContext = productContextParts.join('\n');

    // 使用视觉模型分析所有图片（产品图+模特图+包装图+竞品图）
    // 产品相关图片放在前面，确保 AI 先看到产品外观再对照竞品排版
    const allImages = [
      ...(productImages || []).map(url => ({ url })),
      ...(modelImages || []).map(url => ({ url })),
      ...(packagingImages || []).map(url => ({ url })),
      ...competitorImages.map(url => ({ url })),
    ];

    const hasProduct = productImages && productImages.length > 0;
    const hasModel = modelImages && modelImages.length > 0;
    const hasPackaging = packagingImages && packagingImages.length > 0;

    const refHints: string[] = [];
    if (hasProduct) refHints.push(`${productImages!.length} 张产品实物图`);
    if (hasModel) refHints.push(`${modelImages!.length} 张模特图`);
    if (hasPackaging) refHints.push(`${packagingImages!.length} 张包装图`);
    const refList = refHints.join('、');

    const refInstructions: string[] = [];
    if (hasProduct) refInstructions.push('请参考产品图中的产品外观，在生图提示词中描述产品所在场景和构图。');
    if (hasModel) refInstructions.push('请参考模特图中的模特外形，在需要模特出镜的屏幕中描述模特场景。');
    if (hasPackaging) refInstructions.push('请参考包装图的外观，在需要展示包装的屏幕中描述包装展示场景。');

    const visionPrompt = refHints.length > 0
      ? `${productContext}\n\n【重要】已上传 ${refList}。${refInstructions.join(' ')}\n\n请拆解竞品详情页，逐屏分析排版和风格，生成适合用户产品的生图提示词。`
      : `${productContext}\n\n请拆解竞品详情页，逐屏分析排版和风格，生成适合用户产品的生图提示词。`;

    console.log('[analyze] calling vision model with', allImages.length, 'images...');
    let result: string;
    try {
      result = await callVisionLLM(
        AUTO_ANALYZE_PROMPT,
        visionPrompt,
        allImages,
      );
      console.log('[analyze] vision model response length:', result?.length || 0);
    } catch (ve) {
      console.error('[analyze] vision model call failed:', ve instanceof Error ? ve.message : ve);
      throw ve;
    }

    // 解析结果
    let analyses: CompetitorScreenAnalysis[] = [];
    let overallStyle: CompetitorOverallStyle | null = null;
    let recognizedProductName = name;
    let recognizedSellingPoints = points;
    try {
      const jsonMatch = result.match(/\{[\s\S]*\}/);
      console.log('[analyze] JSON match found:', !!jsonMatch, 'length:', jsonMatch?.[0]?.length || 0);
      if (jsonMatch) {
        const parsed = JSON.parse(jsonMatch[0]);
        analyses = parsed.analyses || [];
        // 提取整体风格定调
        if (parsed.overallStyle) {
          overallStyle = parsed.overallStyle;
        }
        // 提取AI识别的产品信息
        if (parsed.productInfo) {
          if (!recognizedProductName && parsed.productInfo.productName) {
            recognizedProductName = parsed.productInfo.productName;
          }
          if (!recognizedSellingPoints && parsed.productInfo.coreSellingPoints) {
            recognizedSellingPoints = parsed.productInfo.coreSellingPoints.join('、');
          }
        }
      }
    } catch (pe) {
      console.error('[analyze] JSON parse error:', pe instanceof Error ? pe.message : pe);
      console.error('[analyze] raw response first 500 chars:', result?.slice(0, 500));
      analyses = Array.from({ length: pageCount }, (_, i) => ({
        screenIndex: i + 1,
        screenRole: i === 0 ? '首屏' : '详情页',
        layoutDescription: '竞品拆解未能完整解析，请手动调整',
        copyText: '请根据产品信息补充文案',
        visualStyle: '参考竞品整体风格',
        colorPalette: '参考竞品配色',
        compositionDetail: '参考竞品构图',
        imageGenerationPrompt: `电商产品详情页第${i + 1}屏，高质量商业摄影，专业排版`,
      }));
    }

    // 确保数量正确
    while (analyses.length < pageCount) {
      const i = analyses.length;
      analyses.push({
        screenIndex: i + 1,
        screenRole: '详情页',
        layoutDescription: '继续延续前屏风格',
        copyText: '补充产品卖点文案',
        visualStyle: '与整体风格一致',
        colorPalette: '保持统一配色',
        compositionDetail: '延续整体构图逻辑',
        imageGenerationPrompt: `电商产品详情页第${i + 1}屏，${recognizedProductName}，${recognizedSellingPoints}，高质量商业摄影，专业排版`,
      });
    }

    const finalAnalyses = analyses.slice(0, pageCount);

    // 保存 session 到 store
    const now = new Date().toISOString();
    const existingSession = getAutoDesignSession(id);
    const session: AutoDesignSession = {
      id: existingSession?.id || `ads-${Date.now()}`,
      projectId: id,
      status: 'ANALYZED',
      competitorImages,
      productImages: productImages || existingSession?.productImages || [],
      modelImages: modelImages || existingSession?.modelImages || [],
      packagingImages: packagingImages || existingSession?.packagingImages || [],
      detailPageCount: pageCount,
      productName: recognizedProductName,
      sellingPoints: recognizedSellingPoints,
      productInfoFilePath: productInfoFilePath || existingSession?.productInfoFilePath,
      overallStyle,
      analyses: finalAnalyses,
      generatedBatch: existingSession?.generatedBatch || 0,
      generatedScreenIndices: existingSession?.generatedScreenIndices || [],
      createdAt: existingSession?.createdAt || now,
      updatedAt: now,
    };
    setAutoDesignSession(id, session);

    // 记录快照
    saveSnapshot(id, { type: 'ANALYZE', label: `自动化设计-竞品拆解完成（${finalAnalyses.length}屏）` });

    return NextResponse.json({
      analyses: finalAnalyses,
      overallStyle,
      productInfo: {
        productName: recognizedProductName,
        sellingPoints: recognizedSellingPoints,
      },
      session,
    });
  } catch (error) {
    console.error('Auto-design analyze failed:', error);
    return NextResponse.json({ error: '竞品拆解失败' }, { status: 500 });
  }
}
