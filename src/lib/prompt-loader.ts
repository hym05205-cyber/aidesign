import fs from 'fs';
import path from 'path';
import * as defaultPrompts from '@/lib/prompts';

const PROMPTS_FILE = path.join(process.cwd(), 'src', 'lib', 'prompts-custom.json');

const COPY_PLAN_KEYS = [
  'PHASE3A_FABE_ANALYSIS',
  'PHASE3B_FIRST_SCREEN',
  'PHASE3C_DETAIL_SCREEN',
  'PHASE3D_MAIN_IMAGE',
  'PHASE3E_DETAIL_STYLE_REFS',
] as const;

type CopyPlanKey = typeof COPY_PLAN_KEYS[number];

let customCache: Record<string, string> | null = null;
let customCacheTime = 0;

function readCustom(): Record<string, string> {
  const now = Date.now();
  // 缓存 5 秒
  if (customCache && now - customCacheTime < 5000) return customCache;
  try {
    if (fs.existsSync(PROMPTS_FILE)) {
      const data = fs.readFileSync(PROMPTS_FILE, 'utf-8');
      customCache = JSON.parse(data);
      customCacheTime = now;
      return customCache!;
    }
  } catch {
    // ignore
  }
  customCache = {};
  customCacheTime = now;
  return customCache;
}

/**
 * 获取文案规划提示词（优先使用自定义覆盖，回退到默认）
 */
export function getCopyPlanPrompt(key: CopyPlanKey): string {
  const custom = readCustom();
  if (custom[key]) return custom[key];
  return (defaultPrompts as Record<string, string>)[key] ?? '';
}

/**
 * 获取所有文案规划提示词
 */
export function getAllCopyPlanPrompts(): Record<CopyPlanKey, { content: string; isCustom: boolean }> {
  const custom = readCustom();
  const result = {} as Record<CopyPlanKey, { content: string; isCustom: boolean }>;
  for (const key of COPY_PLAN_KEYS) {
    const isCustom = !!custom[key];
    result[key] = {
      content: isCustom ? custom[key] : (defaultPrompts as Record<string, string>)[key] ?? '',
      isCustom,
    };
  }
  return result;
}

/**
 * 清除提示词缓存（写入后调用）
 */
export function clearPromptCache(): void {
  customCache = null;
  customCacheTime = 0;
}
