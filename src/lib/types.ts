// ============ 项目 ============
export interface Project {
  id: string;
  name: string;
  productName: string;
  brandName: string;
  platform: string;
  aspectRatio: string;
  screenCount: number;
  // 用户输入的产品信息（4个基础字段 + 核心卖点）
  baseInfo: string;           // 产品基础信息（类型、形态等）
  sellingPoints: string;      // 核心卖点
  visualKeywords: string;     // 主视觉关键词
  productSize: string;        // 产品尺寸总结
  materialCraft: string;      // 材质工艺
  targetAudience: string;     // 目标受众
  // AI 分析结果
  status: ProjectStatus;
  productIdentityJson: string | null;
  styleLockJson: string | null;
  sceneLockJson: string | null;
  currentTemplateId: string | null;
  copyPlanJson: string | null;
  completedPhases: string[];
  firstScreenApproved: boolean;
  createdAt: string;
  updatedAt: string;
}

export type ProjectStatus =
  | 'EMPTY'
  | 'ASSETS_UPLOADED'
  | 'IDENTITY_ANALYZED'
  | 'STYLE_LOCKED'
  | 'COPY_PLANNED'
  | 'COPY_CONFIRMED'
  | 'FIRST_SCREEN_APPROVED'
  | 'READY_EXPORT';

// ============ 资产 ============
export type AssetType =
  | 'PRODUCT_VIEW'
  | 'DETAIL'
  | 'PACKAGING'
  | 'COMPETITOR'
  | 'MODEL_REFERENCE'
  | 'AUTO_DESIGN_COMPETITOR'
  | 'AUTO_DESIGN_PRODUCT'
  | 'AUTO_DESIGN_MODEL'
  | 'AUTO_DESIGN_PACKAGING'
  | 'PRODUCT_INFO'
  | 'OTHER';

export interface Asset {
  id: string;
  projectId: string;
  type: AssetType;
  filename: string;
  path: string;
  mimeType: string;
  width: number;
  height: number;
  createdAt: string;
}

// ============ 屏幕 ============
export type ScreenStatus =
  | 'DRAFT'
  | 'PENDING'
  | 'COPY_CONFIRMED'
  | 'IMAGE_GENERATING'
  | 'IMAGE_READY'
  | 'REVISION_REQUIRED'
  | 'APPROVED';

export type ScreenType =
  | 'FIRST_SCREEN'
  | 'DETAIL_SCREEN'
  | 'MAIN_IMAGE'
  | 'BRAND_OPENING'
  | 'FEATURE_HIGHLIGHT'
  | 'SCENARIO'
  | 'QUALITY'
  | 'SOCIAL_PROOF'
  | 'CTA'
  | 'SPEC'
  | 'FAQ'
  | 'BRAND_STORY';

export interface ScreenLayout {
  textArea: string;
  titleAlign: string;
  imageFocus: string;
}

export interface Screen {
  id: string;
  projectId: string;
  index: number;
  screenType: ScreenType | null;
  title: string;
  headline: string;
  subheadline: string;
  bodyCopy: string;
  bulletsJson: string;
  visualStrategy: string;
  imageDescription: string;
  cleanPrompt: string;
  cleanPromptNoText: string;
  negativePrompt: string;
  layoutJson: string;
  status: ScreenStatus;
  cleanImagePath: string | null;
  cleanImagePathNoText: string | null;
  finalImagePath: string | null;
  // 参考图勾选项
  referenceOptions?: ScreenReferenceOptions;
  // 自定义参考图（用户为这一屏单独上传的参考图）
  customReferenceImagePath?: string | null;
}

/** 每张图的参考图勾选配置 */
export interface ScreenReferenceOptions {
  usePackaging?: boolean;      // 勾选包装图作为参考
  useCompetitor?: boolean;     // 勾选竞品参考
  useModel?: boolean;          // 勾选模特参考
  competitorAssetId?: string;  // 选中的竞品图片 ID
  packagingAssetId?: string;   // 选中的包装图 ID
  modelAssetId?: string;       // 选中的模特图 ID
}

// ============ 风格模板 ============
export interface StyleTemplate {
  id: string;
  name: string;
  description: string;
  positivePrompt: string;
  negativePrompt: string;
  textureStyle: string;
  atmosphere: string;
  copyGuide: string;
  defaultLayout?: ScreenLayout;
  colorPalette?: string[];
  tags?: string[];
  isBuiltin?: boolean;
  isFavorite?: boolean;
  isCustom?: boolean;
}

// ============ FABE 高亮结构 ============
export interface FABEHighlight {
  feature: string;               // 产品特征
  advantage: string;             // 差异化优势
  benefit: string;               // 用户利益+情感价值
  evidence: string;              // 支撑证据
  isCoreSellingPoint: boolean;   // 是否为核心卖点
}

// ============ 文案规划 ============
export interface FirstScreenCopyPlan {
  headline: string;
  subheadline: string;
  bodyCopy?: string;
  bullets?: string[];
  tagline?: string;              // 一句话记忆点
  visualDirection?: string;
  visualStrategy?: string;
  sceneDescription?: string;
  planName?: string;
  targetSellingPoint?: string;   // 对应 FABE 中哪个亮点
  evalScore?: number;            // 自评总分 1-10
  evalFeedback?: string;         // 自评反馈
}

export interface DetailScreenCopyPlan {
  title: string;
  headline: string;
  subheadline?: string;
  bodyCopy: string;
  bullets: string[];
  visualStrategy: string;
  planName?: string;
  screenRole?: string;           // EMOTIONAL | DATA_DRIVEN | SELLING_POINT | SCENARIO
  sceneHint?: string;            // 场景提示
  fabeLink?: string;             // 对应 FABE 中的哪个亮点
  emotionGoal?: string;          // 要触发什么情绪
}

export interface MainImageCopyPlan {
  mainTitle: string;
  subTitle: string;
  visualSuggestion: string;
  bgColor?: string;
  textLayout?: string;
  targetSellingPoint?: string;
  whyUserWouldClick?: string;
  planName?: string;
  evalScore?: number;            // 自评总分 1-10
  evalFeedback?: string;         // 自评反馈
}

// 整体详情页风格参考（动态生成，贴合产品）
export interface DetailStyleReference {
  styleName: string;
  styleDescription: string;
  productFitReason: string;      // 为什么适合这个产品
  scenarioFit: string;           // 如何贴合使用场景
  sceneDetail: string;           // 场景详细描述
  colorPalette: string;          // 保留兼容（JSON 或文字）
  typographyDirection: string;
  visualKeywords: string | string[];
  atmosphere: string;
  textureDirection?: string;     // 质感方向
  lightingDirection: string;
  imageGenerationGuidance: string; // Image2 生成指导
  negativePrompt: string;
  // 兼容旧字段
  sceneDescription?: string;
  textureMaterial?: string;
  propElements?: string;
}

export interface CopyPlan {
  fabeAnalysis: {
    summary: string;             // 产品核心价值总结
    coreSellingPoint: string;    // 核心卖点（兼容）
    coreValueProposition?: string; // 核心用户利益点
    targetEmotion: string;       // 目标情绪
    highlights: FABEHighlight[]; // FABE 高亮数组
    blueOceanAnalysis?: {        // 蓝海市场分析
      marketGap?: string;
      differentiationDirection?: string;
      valueInnovation?: string;
      noncustomerAppeal?: string;
    };
    productPositioning?: string;
    recommendedCopyTone?: string;
    competitiveAngle?: string;
    userInsight?: string;        // 用户深层洞察
    // 兼容旧字段
    features?: string[];
    advantages?: string[];
    benefits?: string[];
    evidence?: string[];
  };
  firstScreenPlans: FirstScreenCopyPlan[];
  detailStyleRefs: DetailStyleReference[];
  detailScreenPlans: DetailScreenCopyPlan[][];
  mainImagePlans: MainImageCopyPlan[];
  selectedDetailStyleIndex: number;
  selectedFirstScreen: number;
  selectedDetailStyle: number;
  selectedMainImage: number;
}

// ============ 工作流快照 ============
export interface WorkflowSnapshot {
  id: string;
  projectId: string;
  type: string;                   // 快照类型：ANALYZE/COPY_PLAN/GENERATE/CONFIRM
  label: string;                  // 快照描述，如"产品分析完成"、"文案规划完成"
  projectData: Record<string, unknown>;  // 项目数据快照
  screensData: Screen[];          // 屏幕数据快照
  assetsData: Asset[];            // 资产数据快照
  createdAt: string;
}

// ============ 生成历史 ============
export interface GenerationHistory {
  id: string;
  projectId: string;
  screenIndex: number;
  version: number;
  prompt: string;
  negativePrompt: string;
  layout: ScreenLayout;
  style: string;
  cleanImagePath: string | null;
  finalImagePath: string | null;
  createdAt: string;
}

// ============ 成员 ============
export interface Member {
  id: string;
  name: string;
  avatar: string;
  totalImages: number;
  totalProjects: number;
  todayImages: number;
  detailPages: number;
  firstScreens: number;
  mainImages: number;
  lastActiveAt: string;
}

// ============ 图片尺寸 ============
export interface ImageSizeOption {
  label: string;       // 显示名称，如 "1K"
  quality: string;     // 1k / 2k / 4k
  ratio: string;       // 1:1 / 16:9 / 9:16
  width: number;
  height: number;
}

/** 预设尺寸列表 */
export const IMAGE_SIZE_PRESETS: ImageSizeOption[] = [
  // 1K
  { label: '1K 1:1',  quality: '1k', ratio: '1:1',  width: 1024, height: 1024 },
  { label: '1K 16:9', quality: '1k', ratio: '16:9', width: 1920, height: 1088 },
  { label: '1K 9:16', quality: '1k', ratio: '9:16', width: 1088, height: 1920 },
  // 2K
  { label: '2K 1:1',  quality: '2k', ratio: '1:1',  width: 2048, height: 2048 },
  { label: '2K 16:9', quality: '2k', ratio: '16:9', width: 2560, height: 1440 },
  { label: '2K 9:16', quality: '2k', ratio: '9:16', width: 1440, height: 2560 },
  // 4K
  { label: '4K 1:1',  quality: '4k', ratio: '1:1',  width: 2880, height: 2880 },
  { label: '4K 16:9', quality: '4k', ratio: '16:9', width: 3840, height: 2160 },
  { label: '4K 9:16', quality: '4k', ratio: '9:16', width: 2160, height: 3840 },
];

// ============ 导航 ============
export type NavPanel =
  | 'workspace'
  | 'auto-design'
  | 'export'
  | 'style-template'
  | 'prompt-editor'
  | 'history'
  | 'staff-management';

// ============ 自动化设计 ============

export type AutoDesignStatus =
  | 'IDLE'             // 初始状态
  | 'ANALYZING'        // AI 拆解竞品中
  | 'ANALYZED'         // 拆解完成，待确认
  | 'GENERATING'       // 批量生成中
  | 'GENERATED'        // 生成完成，待确认
  | 'CONFIRMED';       // 已确认，可继续生成

/** 竞品拆解的每一屏结果 */
export interface CompetitorScreenAnalysis {
  screenIndex: number;
  screenRole: string;            // 屏幕角色（首屏/卖点展示/参数说明等）
  layoutDescription: string;     // 排版布局描述
  copyText: string;              // 识别出的文案
  visualStyle: string;           // 视觉风格描述
  colorPalette: string;          // 配色方案
  compositionDetail: string;     // 构图细节（产品位置、视觉元素、文字区域）
  imageGenerationPrompt: string; // 用于生图的提示词
}

/** 竞品整体风格定调 */
export interface CompetitorOverallStyle {
  styleName: string;             // 风格命名
  colorTone: string;             // 色调方向
  colorPalette: string;          // 配色方案
  visualStyle: string;           // 视觉风格
  typographyStyle: string;       // 字体排版风格
  atmosphere: string;            // 整体氛围感
  lighting: string;              // 灯光特征
  texture: string;               // 质感方向
  compositionPrinciple: string;  // 构图原则
}

/** 自动化设计会话 */
export interface AutoDesignSession {
  id: string;
  projectId: string;
  status: AutoDesignStatus;
  competitorImages: string[];                        // 竞品图片路径
  productImages: string[];                           // 产品图片路径
  modelImages?: string[];                            // 模特图片路径
  packagingImages?: string[];                        // 包装图片路径
  detailPageCount: number;                           // 详情页数
  productName: string;                               // 产品名称（用户输入或AI识别）
  sellingPoints: string;                             // 核心卖点
  productInfoFilePath?: string;                      // 产品信息文件路径（可选）
  overallStyle: CompetitorOverallStyle | null;       // 竞品整体风格定调
  analyses: CompetitorScreenAnalysis[];              // 竞品拆解结果
  generatedBatch: number;                            // 当前批次号
  generatedScreenIndices: number[];                  // 已生成的 screen index
  createdAt: string;
  updatedAt: string;
}
