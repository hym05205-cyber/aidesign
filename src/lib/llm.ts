// ============================================================
// LLM 调用封装
// ============================================================
// 支持两种模式：
// 1. Coze 环境：自动使用 coze-coding-dev-sdk
// 2. 通用环境：使用 OpenAI 兼容 API（通过环境变量配置）
//
// 环境变量（通用模式必须配置）：
// - LLM_API_KEY: API 密钥
// - LLM_BASE_URL: API 基础 URL（如 https://api.deepseek.com）
// - LLM_MODEL: 模型名称（如 deepseek-chat）
// - LLM_IMAGE_API_KEY: 图片生成 API 密钥（可选，默认同 LLM_API_KEY）
// - LLM_IMAGE_BASE_URL: 图片生成 API URL（可选，默认同 LLM_BASE_URL）
// - LLM_IMAGE_MODEL: 图片生成模型名称（如 gpt-image-2）
// ============================================================

// ============================================================
// 文案模型调用
// ============================================================

/**
 * 调用文案 LLM（非流式）
 * 用于：产品分析、风格场景推荐、文案规划、组装提示词、优化提示词
 */
export async function callLLM(
  systemPrompt: string,
  userMessage: string,
  temperature: number = 0.7,
): Promise<string> {
  const apiKey = process.env.LLM_API_KEY;
  const baseUrl = process.env.LLM_BASE_URL;
  const model = process.env.LLM_MODEL || 'deepseek-chat';

  // Coze 环境自动检测
  if (!apiKey || !baseUrl) {
    return callLLMViaCoze(systemPrompt, userMessage, temperature);
  }

  // 通用 OpenAI 兼容模式
  return callLLMViaOpenAI(baseUrl, apiKey, model, systemPrompt, userMessage, temperature);
}

/**
 * OpenAI 兼容 API 调用（通用模式）
 */
async function callLLMViaOpenAI(
  baseUrl: string,
  apiKey: string,
  model: string,
  systemPrompt: string,
  userMessage: string,
  temperature: number,
): Promise<string> {
  const url = `${baseUrl.replace(/\/+$/, '')}/v1/chat/completions`;

  const response = await fetch(url, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'Authorization': `Bearer ${apiKey}`,
    },
    body: JSON.stringify({
      model,
      messages: [
        { role: 'system', content: systemPrompt },
        { role: 'user', content: userMessage },
      ],
      temperature,
      max_tokens: 8192,
    }),
  });

  if (!response.ok) {
    const errorText = await response.text().catch(() => '');
    console.error(`LLM API error (${response.status}):`, errorText);
    throw new Error(`LLM 调用失败: ${response.status} ${response.statusText}`);
  }

  const data = await response.json() as {
    choices: Array<{ message: { content: string } }>;
  };

  const content = data.choices?.[0]?.message?.content;
  if (!content) {
    throw new Error('LLM 返回内容为空');
  }

  return content;
}

/**
 * Coze 平台 SDK 调用（Coze 环境自动回退）
 */
async function callLLMViaCoze(
  systemPrompt: string,
  userMessage: string,
  temperature: number,
): Promise<string> {
  try {
    // 动态导入，非 Coze 环境不会报错
    const { LLMClient, Config, HeaderUtils } = await import('coze-coding-dev-sdk');
    const { headers } = await import('next/headers');

    const requestHeaders = await headers();
    const customHeaders = HeaderUtils.extractForwardHeaders(requestHeaders);
    const config = new Config();
    const client = new LLMClient(config, customHeaders);

    const messages = [
      { role: 'system' as const, content: systemPrompt },
      { role: 'user' as const, content: userMessage },
    ];

    const response = await client.invoke(messages, {
      model: 'deepseek-v3-2-251201',
      temperature,
    });

    return response.content || '';
  } catch (error) {
    console.error('Coze SDK LLM call failed:', error);
    throw new Error(
      'LLM 调用失败。请配置环境变量 LLM_API_KEY 和 LLM_BASE_URL，或在 Coze 平台中运行。',
    );
  }
}

// ============================================================
// 视觉模型调用（GPT-5.4 支持图片输入）
// ============================================================

interface ImageInput {
  url: string;    // 图片 URL 或本地路径（/uploads/...）
  mimeType?: string;
}

/**
 * 调用视觉 LLM（支持图片输入）
 * 用于：产品分析（读取产品图 + 用户输入 → FEAB亮点）
 * 视觉模型不可用时自动降级到文本模型
 */
export async function callVisionLLM(
  systemPrompt: string,
  textMessage: string,
  images?: ImageInput[],
  temperature: number = 0.7,
): Promise<string> {
  const apiKey = process.env.LLM_VISION_API_KEY || process.env.LLM_API_KEY;
  const baseUrl = process.env.LLM_VISION_BASE_URL || process.env.LLM_BASE_URL;
  const model = process.env.LLM_VISION_MODEL || 'gpt-5.4-mini';

  if (!apiKey || !baseUrl) {
    console.warn('视觉模型未配置，降级到文本模型');
    return callLLM(systemPrompt, textMessage, temperature);
  }

  // 构建 content 数组（文本 + 图片）
  const contentParts: Array<{ type: string; text?: string; image_url?: { url: string } }> = [
    { type: 'text', text: textMessage },
  ];

  let imageCount = 0;
  if (images && images.length > 0) {
    for (const img of images) {
      let imageUrl = img.url;

      // 本地路径转为 data URL（压缩后以避免 413 Request Entity Too Large）
      if (imageUrl.startsWith('/uploads/')) {
        try {
          const fs = await import('fs');
          const path = await import('path');
          const filePath = path.join(process.cwd(), 'public', imageUrl);
          const fileBuffer = fs.readFileSync(filePath);

          // 如果图片 > 500KB，使用 sharp 压缩
          let processedBuffer: Buffer | Uint8Array = fileBuffer;
          const SIZE_LIMIT = 500 * 1024; // 500KB
          if (fileBuffer.length > SIZE_LIMIT) {
            try {
              // eslint-disable-next-line @typescript-eslint/no-explicit-any
              const sharpModule = await import('sharp');
              const sharp = sharpModule.default || sharpModule;
              processedBuffer = await sharp(fileBuffer)
                .resize(2048, 2048, { fit: 'inside', withoutEnlargement: true })
                .jpeg({ quality: 85 })
                .toBuffer();
              console.log(`图片压缩: ${(fileBuffer.length / 1024).toFixed(0)}KB → ${(processedBuffer.length / 1024).toFixed(0)}KB`);
            } catch (sharpErr) {
              // sharp 不可用时，跳过此图片避免 413
              console.warn('sharp 不可用，大图片跳过:', sharpErr instanceof Error ? sharpErr.message : sharpErr);
              imageCount++;
              continue;
            }
          }

          const base64 = processedBuffer.toString('base64');
          const mime = processedBuffer !== fileBuffer ? 'image/jpeg' : (img.mimeType || 'image/png');
          imageUrl = `data:${mime};base64,${base64}`;
        } catch (err) {
          console.error('Failed to read local image for vision:', err);
          continue;
        }
      }

      contentParts.push({
        type: 'image_url',
        image_url: { url: imageUrl },
      });
      imageCount++;
    }
  }

  try {
    const url = `${baseUrl.replace(/\/+$/, '')}/chat/completions`;

    const response = await fetch(url, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${apiKey}`,
      },
      body: JSON.stringify({
        model,
        messages: [
          { role: 'system', content: systemPrompt },
          { role: 'user', content: contentParts },
        ],
        temperature,
        max_tokens: 8192,
      }),
    });

    if (!response.ok) {
      const errorText = await response.text().catch(() => '');
      console.error(`Vision LLM API error (${response.status}):`, errorText);
      throw new Error(`视觉模型调用失败: ${response.status}`);
    }

    const data = await response.json() as {
      choices: Array<{ message: { content: string } }>;
    };

    const content = data.choices?.[0]?.message?.content;
    if (!content) {
      console.error('Vision LLM empty response. Full response:', JSON.stringify(data).slice(0, 1000));
      throw new Error('视觉 LLM 返回内容为空');
    }

    return content;
  } catch (error) {
    console.error('视觉模型调用失败:', error instanceof Error ? error.message : error);
    throw error;
  }
}

// ============================================================
// 图片模型调用
// ============================================================

interface ImageGenerationResult {
  imageUrl: string;
  revisedPrompt?: string;
}

/**
/**
 * 调用图片生成模型 — 统一使用 edits 图生图接口
 * 竞品图/产品图/模特图/包装图全部作为参考图传入
 */
export async function generateImage(
  prompt: string,
  _negativePrompt: string,
  aspectRatio: string = '9:16',
  referenceImages?: { path: string; filename: string; mimeType: string }[],
  screenType?: string,
  customSize?: { width: number; height: number },
): Promise<ImageGenerationResult> {
  const apiKey = process.env.LLM_IMAGE_API_KEY || process.env.LLM_API_KEY;
  const baseUrl = process.env.LLM_IMAGE_BASE_URL || process.env.LLM_BASE_URL;
  const model = process.env.LLM_IMAGE_MODEL || 'gpt-image-2';

  if (!apiKey || !baseUrl) {
    const placeholderUrl = `/api/placeholder/${aspectRatio.replace(':', 'x')}`;
    return { imageUrl: placeholderUrl, revisedPrompt: prompt };
  }

  try {
    // 尺寸
    let size: string;
    if (customSize) {
      size = `${customSize.width}x${customSize.height}`;
    } else {
      const sizeMap: Record<string, string> = {
        first_screen: '1088x1920',
        detail: '1088x1920',
        main_image: '1024x1024',
      };
      size = sizeMap[screenType ?? 'detail'] || '1088x1920';
    }

    // 构图比例提示
    const ratioGuide: Record<string, string> = {
      '9:16': '[竖版构图9:16] 请生成竖版长图',
      '1:1': '[方形构图1:1] 请生成正方形图片',
      '16:9': '[横版构图16:9] 请生成横版宽图',
      '3:4': '[竖版构图3:4] 请生成竖版图片',
      '4:3': '[横版构图4:3] 请生成横版图片',
      '2:3': '[竖版构图2:3] 请生成竖版长图',
    };
    const ratioPrefix = ratioGuide[aspectRatio] || '';
    const finalPrompt = ratioPrefix ? `${ratioPrefix}。${prompt}` : prompt;

    // 构建图片 URL 列表
    const publicBase = process.env.PUBLIC_BASE_URL || (
      (() => { const h = process.env.HOSTNAME || 'localhost'; const p = process.env.PORT || '5000'; const prot = h.includes('.') && !h.startsWith('172.') && !h.startsWith('192.') && !h.startsWith('10.') && h !== 'localhost' ? 'https' : 'http'; return `${prot}://${h}:${p}`; })()
    );

    const imageUrls = (referenceImages && referenceImages.length > 0)
      ? referenceImages.map(ref => ({
          image_url: ref.path.startsWith('http') ? ref.path : `${publicBase}${ref.path}`,
        }))
      : [];

    // 先尝试 edits 图生图，失败则回退 generations 文生图
    const editsEndpoint = `${baseUrl.replace(/\/+$/, '')}/v1/images/edits`;
    const gensEndpoint = `${baseUrl.replace(/\/+$/, '')}/v1/images/generations`;

    let response: Response | null = null;

    // 尝试 edits
    if (imageUrls.length > 0) {
      const editsBody: Record<string, unknown> = {
        images: imageUrls,
        prompt: finalPrompt,
        n: 1,
        size,
        background: 'auto',
        quality: 'auto',
        output_format: 'png',
      };
      if (model) editsBody.model = model;

      console.log(`[generateImage] trying edits, ${imageUrls.length} ref images`);
      const editsRes = await fetch(editsEndpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'Authorization': `Bearer ${apiKey}` },
        body: JSON.stringify(editsBody),
      });
      if (editsRes.ok) {
        response = editsRes;
        console.log('[generateImage] edits success');
      } else {
        const errText = await editsRes.text().catch(() => '');
        console.warn(`[generateImage] edits failed (${editsRes.status}), fallback to generations. ${errText.slice(0, 200)}`);
      }
    }

    // 回退 generations
    if (!response) {
      const gensBody: Record<string, unknown> = {
        prompt: finalPrompt,
        n: 1,
        size,
        background: 'auto',
        quality: 'auto',
        output_format: 'png',
      };
      if (model) gensBody.model = model;
      console.log('[generateImage] generations mode');
      response = await fetch(gensEndpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'Authorization': `Bearer ${apiKey}` },
        body: JSON.stringify(gensBody),
      });
    }

    if (!response!.ok) {
      const errorText = await response!.text().catch(() => '');
      console.error(`Image API error (${response!.status}): ${errorText.slice(0, 300)}`);
      const placeholderUrl = `/api/placeholder/${aspectRatio.replace(':', 'x')}`;
      return { imageUrl: placeholderUrl, revisedPrompt: prompt };
    }

    const data = await response!.json() as {
      data: Array<{ url?: string; revised_prompt?: string; b64_json?: string }>;
    };

    const imageResult = data.data?.[0];
    if (imageResult?.url) {
      const localPath = await downloadImageToLocal(imageResult.url);
      return {
        imageUrl: localPath || imageResult.url,
        revisedPrompt: imageResult.revised_prompt,
      };
    }

    if (imageResult?.b64_json) {
      const localPath = await saveBase64ImageToLocal(imageResult.b64_json);
      return {
        imageUrl: localPath || `data:image/png;base64,${imageResult.b64_json}`,
        revisedPrompt: imageResult.revised_prompt,
      };
    }

    const placeholderUrl = `/api/placeholder/${aspectRatio.replace(':', 'x')}`;
    return { imageUrl: placeholderUrl, revisedPrompt: prompt };
  } catch (error) {
    console.error('Image generation failed:', error);
    const placeholderUrl = `/api/placeholder/${aspectRatio.replace(':', 'x')}`;
    return { imageUrl: placeholderUrl, revisedPrompt: prompt };
  }
}

// ============================================================
// 图片本地存储工具
// ============================================================

/**
 * 下载远程图片到本地 public/uploads/generated/ 目录
 * 返回本地路径如 /uploads/generated/xxx.png
 */
async function downloadImageToLocal(remoteUrl: string): Promise<string | null> {
  try {
    const fs = await import('fs');
    const path = await import('path');

    const dir = path.join(process.cwd(), 'public', 'uploads', 'generated');
    if (!fs.existsSync(dir)) {
      fs.mkdirSync(dir, { recursive: true });
    }

    const id = Math.random().toString(36).substring(2, 8) + Date.now().toString(36);
    const filename = `${id}.png`;
    const filePath = path.join(dir, filename);

    const response = await fetch(remoteUrl);
    if (!response.ok) return null;

    const arrayBuffer = await response.arrayBuffer();
    fs.writeFileSync(filePath, Buffer.from(arrayBuffer));

    return `/uploads/generated/${filename}`;
  } catch (err) {
    console.error('Failed to download image to local:', err);
    return null;
  }
}

/**
 * 将 base64 图片数据保存到本地
 */
async function saveBase64ImageToLocal(b64Data: string): Promise<string | null> {
  try {
    const fs = await import('fs');
    const path = await import('path');

    const dir = path.join(process.cwd(), 'public', 'uploads', 'generated');
    if (!fs.existsSync(dir)) {
      fs.mkdirSync(dir, { recursive: true });
    }

    const id = Math.random().toString(36).substring(2, 8) + Date.now().toString(36);
    const filename = `${id}.png`;
    const filePath = path.join(dir, filename);

    fs.writeFileSync(filePath, Buffer.from(b64Data, 'base64'));

    return `/uploads/generated/${filename}`;
  } catch (err) {
    console.error('Failed to save base64 image to local:', err);
    return null;
  }
}

// ============================================================
// 工具函数
// ============================================================

/**
 * 从 LLM 响应中提取 JSON
 */
export function extractJSON(text: string): unknown {
  // 尝试直接解析
  try {
    return JSON.parse(text);
  } catch {
    // 尝试提取 JSON 块
    const jsonMatch = text.match(/```(?:json)?\s*([\s\S]*?)```/);
    if (jsonMatch) {
      return JSON.parse(jsonMatch[1].trim());
    }
    // 尝试找到第一个 { 或 [ 开始的 JSON
    const startBrace = text.indexOf('{');
    const startBracket = text.indexOf('[');
    let start = -1;
    if (startBrace >= 0 && startBracket >= 0) {
      start = Math.min(startBrace, startBracket);
    } else if (startBrace >= 0) {
      start = startBrace;
    } else if (startBracket >= 0) {
      start = startBracket;
    }

    if (start >= 0) {
      const endBrace = text.lastIndexOf('}');
      const endBracket = text.lastIndexOf(']');
      const end = Math.max(endBrace, endBracket);
      if (end > start) {
        return JSON.parse(text.substring(start, end + 1));
      }
    }
    throw new Error('无法从响应中提取 JSON');
  }
}
