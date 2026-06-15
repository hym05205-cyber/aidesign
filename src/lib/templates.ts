import type { StyleTemplate } from './types';

export const STYLE_TEMPLATES: StyleTemplate[] = [
  {
    id: 'cream-style',
    name: '奶油风',
    description: '柔和温暖的奶油色调，哑光质感，适合家居/美妆/生活类产品，营造温柔治愈的视觉氛围',
    positivePrompt:
      '一张{产品名}的产品摄影图，柔和奶油与象牙白色调，温暖哑光质感，左侧自然窗光柔和漫射阴影，极简构图大量留白，细腻丝滑的表面质感，舒适温馨的氛围，高级生活方式摄影，浅米色背景，8K超高清分辨率，商业级产品摄影',
    negativePrompt:
      '硬阴影,深色,高对比度,杂乱背景,低质量,模糊,过曝,噪点,颗粒感,硬闪光灯,霓虹色,冷色调,粗糙质感,混乱排版,水印,文字覆盖',
    textureStyle: '哑光柔和质感，奶油色系为主色调（米白/浅驼/淡粉），表面细腻无光泽，触感温润',
    atmosphere: '温暖、舒适、治愈、轻盈，仿佛午后阳光洒入白色纱帘的客厅',
    copyGuide: '文案宜简短柔和，多用感官词汇（柔软/细腻/温润），避免硬性销售话术，标题控制在6字以内，副标题可用提问句式引发共鸣',
    defaultLayout: { textArea: '底部说明区', titleAlign: '居中', imageFocus: '产品居中' },
    colorPalette: ['#FFF8F0', '#F5E6D3', '#D4A574', '#8B7355'],
    tags: ['奶油风', '温柔', '治愈系'],
    isBuiltin: true,
    isFavorite: false,
  },
  {
    id: 'bauhaus-style',
    name: '包豪斯风',
    description: '几何构成，功能至上，红黄蓝三原色搭配黑白灰，适合科技/家居/文具类产品，传递理性秩序的先锋美学',
    positivePrompt:
      '一张{产品名}的产品摄影图，包豪斯设计美学，几何构图搭配红黄蓝三原色与黑白灰，粗体无衬线字体排版，功能至上的极简设计，干净直线与直角，结构化网格系统，工业级精准灯光，高对比度，现代主义产品摄影，8K超高清分辨率',
    negativePrompt:
      '有机形状,粉彩色,繁复装饰,杂乱,低质量,模糊,渐变背景,柔光,浪漫,花卉图案,曲线,装饰元素,水印',
    textureStyle: '工业级哑光质感，几何色块拼接，三原色（红#E53935/黄#FFD600/蓝#1A73E8）+ 黑白灰，无衬线字体',
    atmosphere: '理性、秩序、力量、前卫，功能即形式的极简哲学',
    copyGuide: '文案简洁有力，多用数据/参数/技术词汇，避免感性描述，标题可用等宽字体，信息密度可适当提高，每屏控制在1个核心信息点',
    defaultLayout: { textArea: '左侧标题区', titleAlign: '左对齐', imageFocus: '产品几何构图' },
    colorPalette: ['#E53935', '#FFD600', '#1A73E8', '#1A1A1A'],
    tags: ['包豪斯', '几何', '功能主义'],
    isBuiltin: true,
    isFavorite: false,
  },
];

export function getTemplateById(id: string): StyleTemplate | undefined {
  return STYLE_TEMPLATES.find((t) => t.id === id);
}
