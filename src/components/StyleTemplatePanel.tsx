'use client';

import { useState } from 'react';
import { Star, StarOff, Check, Plus, X, ChevronDown, ChevronUp } from 'lucide-react';
import { STYLE_TEMPLATES } from '@/lib/templates';
import type { StyleTemplate } from '@/lib/types';

interface StyleTemplatePanelProps {
  currentTemplateId: string | null;
  onSelectTemplate: (templateId: string) => void;
  customTemplates?: StyleTemplate[];
  onAddCustomTemplate?: (template: StyleTemplate) => void;
  onApplyToGenerate?: (templateId: string) => void;
}

export default function StyleTemplatePanel({
  currentTemplateId,
  onSelectTemplate,
  customTemplates = [],
  onAddCustomTemplate,
  onApplyToGenerate,
}: StyleTemplatePanelProps) {
  const [showMyTemplates, setShowMyTemplates] = useState(false);
  const [favorites, setFavorites] = useState<Set<string>>(new Set());
  const [searchQuery, setSearchQuery] = useState('');
  const [showCreateForm, setShowCreateForm] = useState(false);
  const [expandedTemplateId, setExpandedTemplateId] = useState<string | null>(null);

  // 新建模板表单
  const [newTemplate, setNewTemplate] = useState({
    name: '',
    description: '',
    positivePrompt: '',
    negativePrompt: '',
    textureStyle: '',
    atmosphere: '',
    copyGuide: '',
  });

  const allTemplates = showMyTemplates
    ? customTemplates
    : STYLE_TEMPLATES.filter((t) => {
        if (searchQuery === '') return true;
        return t.name.includes(searchQuery) || t.description.includes(searchQuery);
      });

  const toggleFavorite = (id: string) => {
    setFavorites((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const handleCreateTemplate = () => {
    if (!newTemplate.name || !newTemplate.positivePrompt) return;
    const template: StyleTemplate = {
      id: `custom_${Date.now()}`,
      name: newTemplate.name,
      description: newTemplate.description,
      positivePrompt: newTemplate.positivePrompt,
      negativePrompt: newTemplate.negativePrompt || 'low quality, blurry, distorted, deformed, ugly, bad anatomy',
      textureStyle: newTemplate.textureStyle,
      atmosphere: newTemplate.atmosphere,
      copyGuide: newTemplate.copyGuide,
      isCustom: true,
    };
    onAddCustomTemplate?.(template);
    setNewTemplate({
      name: '', description: '', positivePrompt: '', negativePrompt: '',
      textureStyle: '', atmosphere: '', copyGuide: '',
    });
    setShowCreateForm(false);
  };

  return (
    <div className="space-y-5">
      <div>
        <h2 className="text-2xl font-bold text-ink">风格模板</h2>
        <p className="text-sm text-neutral-500 mt-1">选择预设风格模板或创建自定义模板，每个模板包含完整的生图提示词</p>
      </div>

      <div className="panel p-5">
        {/* 切换预设/我的模板 */}
        <div className="flex gap-2 mb-4">
          <button
            onClick={() => setShowMyTemplates(false)}
            className={`px-4 py-1.5 rounded-md text-sm font-medium transition-colors ${
              !showMyTemplates ? 'bg-ink text-white' : 'bg-neutral-100 text-neutral-600 hover:bg-neutral-200'
            }`}
          >
            预设模板
          </button>
          <button
            onClick={() => setShowMyTemplates(true)}
            className={`px-4 py-1.5 rounded-md text-sm font-medium transition-colors ${
              showMyTemplates ? 'bg-ink text-white' : 'bg-neutral-100 text-neutral-600 hover:bg-neutral-200'
            }`}
          >
            我的模板
          </button>
        </div>

        {/* 搜索 + 新建 */}
        <div className="flex items-center gap-3 mb-4">
          <input
            type="text"
            className="field flex-1 text-sm"
            placeholder="搜索模板名称..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
          />
          {showMyTemplates && (
            <button
              className="btn btn-primary"
              onClick={() => setShowCreateForm(!showCreateForm)}
            >
              <Plus className="w-4 h-4" />
              新建模板
            </button>
          )}
        </div>

        {/* 新建模板表单 */}
        {showCreateForm && (
          <div className="border border-moss/30 bg-moss/5 rounded-md p-4 mb-4 space-y-3">
            <div className="flex items-center justify-between">
              <h4 className="text-sm font-bold text-ink">新建自定义模板</h4>
              <button onClick={() => setShowCreateForm(false)} className="text-neutral-400 hover:text-ink">
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="label">模板名称 *</label>
                <input className="field text-sm" placeholder="例如：奶油风"
                  value={newTemplate.name} onChange={(e) => setNewTemplate(p => ({ ...p, name: e.target.value }))} />
              </div>
              <div>
                <label className="label">描述</label>
                <input className="field text-sm" placeholder="简短描述风格特点"
                  value={newTemplate.description} onChange={(e) => setNewTemplate(p => ({ ...p, description: e.target.value }))} />
              </div>
            </div>
            <div>
              <label className="label">正面提示词 *</label>
              <textarea className="field text-sm min-h-[80px]"
                placeholder={`完整的英文生图提示词模板，可用变量：{产品名} {品牌} {卖点}\n例如：{产品名} product photography, cream tone background, soft diffused lighting...`}
                value={newTemplate.positivePrompt} onChange={(e) => setNewTemplate(p => ({ ...p, positivePrompt: e.target.value }))} />
            </div>
            <div>
              <label className="label">负面提示词</label>
              <textarea className="field text-sm min-h-[40px]"
                placeholder="low quality, blurry, distorted, deformed..."
                value={newTemplate.negativePrompt} onChange={(e) => setNewTemplate(p => ({ ...p, negativePrompt: e.target.value }))} />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="label">质感风格</label>
                <input className="field text-sm" placeholder="例如：磨砂质感、哑光"
                  value={newTemplate.textureStyle} onChange={(e) => setNewTemplate(p => ({ ...p, textureStyle: e.target.value }))} />
              </div>
              <div>
                <label className="label">氛围</label>
                <input className="field text-sm" placeholder="例如：温暖居家、高级感"
                  value={newTemplate.atmosphere} onChange={(e) => setNewTemplate(p => ({ ...p, atmosphere: e.target.value }))} />
              </div>
            </div>
            <div>
              <label className="label">文案指引</label>
              <input className="field text-sm" placeholder="例如：简洁克制，留白多，关键词驱动"
                value={newTemplate.copyGuide} onChange={(e) => setNewTemplate(p => ({ ...p, copyGuide: e.target.value }))} />
            </div>
            <button className="btn btn-primary" onClick={handleCreateTemplate}
              disabled={!newTemplate.name || !newTemplate.positivePrompt}>
              <Check className="w-4 h-4" />
              创建模板
            </button>
          </div>
        )}

        {/* 模板列表 */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
          {allTemplates.map((template) => {
            const isSelected = currentTemplateId === template.id;
            const isFav = favorites.has(template.id);
            const isExpanded = expandedTemplateId === template.id;
            return (
              <div key={template.id} className={`
                border rounded-md cursor-pointer transition-all
                ${isSelected ? 'border-moss bg-moss/5 ring-2 ring-moss/20' : 'border-line hover:border-moss/50 hover:shadow-sm'}
              `}>
                {/* 卡片主体 */}
                <div className="p-3" onClick={() => onSelectTemplate(template.id)}>
                  <div className="flex items-start justify-between">
                    <div className="flex-1">
                      <p className="text-sm font-semibold text-ink">{template.name}</p>
                      <p className="text-xs text-neutral-500 mt-0.5 line-clamp-2">{template.description}</p>
                    </div>
                    <div className="flex items-center gap-1 shrink-0 ml-2">
                      {isSelected && (
                        <div className="w-5 h-5 bg-moss rounded-full flex items-center justify-center">
                          <Check className="w-3 h-3 text-white" />
                        </div>
                      )}
                      <button onClick={(e) => { e.stopPropagation(); toggleFavorite(template.id); }}
                        className="text-neutral-300 hover:text-amber-500 transition-colors">
                        {isFav ? <Star className="w-3.5 h-3.5 fill-amber-400 text-amber-400" /> : <StarOff className="w-3.5 h-3.5" />}
                      </button>
                    </div>
                  </div>

                  {/* 质感 + 氛围标签 */}
                  <div className="flex gap-2 mt-2 flex-wrap">
                    {template.textureStyle && (
                      <span className="text-[10px] px-1.5 py-0.5 bg-neutral-100 text-neutral-600 rounded">
                        {template.textureStyle}
                      </span>
                    )}
                    {template.atmosphere && (
                      <span className="text-[10px] px-1.5 py-0.5 bg-neutral-100 text-neutral-600 rounded">
                        {template.atmosphere}
                      </span>
                    )}
                  </div>
                </div>

                {/* 展开/收起提示词详情 */}
                <button
                  className="w-full border-t border-line px-3 py-1.5 flex items-center justify-center gap-1 text-xs text-neutral-400 hover:text-neutral-600 hover:bg-neutral-50 transition-colors"
                  onClick={(e) => { e.stopPropagation(); setExpandedTemplateId(isExpanded ? null : template.id); }}
                >
                  {isExpanded ? <ChevronUp className="w-3 h-3" /> : <ChevronDown className="w-3 h-3" />}
                  {isExpanded ? '收起详情' : '查看提示词'}
                </button>

                {isExpanded && (
                  <div className="border-t border-line px-3 py-2.5 bg-neutral-50 space-y-2.5" onClick={(e) => e.stopPropagation()}>
                    <div>
                      <p className="text-[10px] font-semibold uppercase text-neutral-400 mb-0.5">正面提示词</p>
                      <p className="text-xs text-neutral-700 font-mono leading-relaxed break-all whitespace-pre-wrap">
                        {template.positivePrompt}
                      </p>
                    </div>
                    <div>
                      <p className="text-[10px] font-semibold uppercase text-neutral-400 mb-0.5">负面提示词</p>
                      <p className="text-xs text-neutral-700 font-mono leading-relaxed break-all">
                        {template.negativePrompt}
                      </p>
                    </div>
                    {template.copyGuide && (
                      <div>
                        <p className="text-[10px] font-semibold uppercase text-neutral-400 mb-0.5">文案指引</p>
                        <p className="text-xs text-neutral-700">{template.copyGuide}</p>
                      </div>
                    )}
                    {onApplyToGenerate && (
                      <button
                        className="btn btn-primary text-xs h-7 w-full mt-1"
                        onClick={() => onApplyToGenerate(template.id)}
                      >
                        应用到生图工作台
                      </button>
                    )}
                  </div>
                )}
              </div>
            );
          })}
        </div>

        {allTemplates.length === 0 && (
          <div className="text-center py-8 text-neutral-400 text-sm">
            {showMyTemplates ? '还没有自定义模板，点击上方"新建模板"创建' : '没有找到匹配的模板'}
          </div>
        )}
      </div>
    </div>
  );
}
