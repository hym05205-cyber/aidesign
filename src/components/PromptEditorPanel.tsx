'use client';

import { useState, useEffect, useCallback } from 'react';
import { ChevronDown, ChevronUp, RotateCcw, Save, RefreshCw, FileText } from 'lucide-react';
import { toast } from 'sonner';

interface PromptItem {
  key: string;
  label: string;
  phase: string;
  content: string;
  isCustom: boolean;
}

export default function PromptEditorPanel() {
  const [prompts, setPrompts] = useState<PromptItem[]>([]);
  const [expandedKeys, setExpandedKeys] = useState<Set<string>>(new Set());
  const [editedContents, setEditedContents] = useState<Record<string, string>>({});
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  // 加载提示词
  const fetchPrompts = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch('/api/prompts');
      if (!res.ok) throw new Error('加载失败');
      const data = await res.json();
      setPrompts(data.prompts);
      // 初始化编辑内容
      const contents: Record<string, string> = {};
      for (const p of data.prompts) {
        contents[p.key] = p.content;
      }
      setEditedContents(contents);
    } catch (err) {
      toast.error('加载提示词失败');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchPrompts();
  }, [fetchPrompts]);

  const toggleExpand = (key: string) => {
    setExpandedKeys(prev => {
      const next = new Set(prev);
      if (next.has(key)) next.delete(key);
      else next.add(key);
      return next;
    });
  };

  const handleContentChange = (key: string, content: string) => {
    setEditedContents(prev => ({ ...prev, [key]: content }));
  };

  // 一键更新所有修改
  const handleUpdateAll = async () => {
    setSaving(true);
    try {
      const updates = Object.entries(editedContents)
        .filter(([key, content]) => {
          const original = prompts.find(p => p.key === key);
          return original && content !== original.content;
        })
        .map(([key, content]) => ({ key, content }));

      if (updates.length === 0) {
        toast.info('没有需要更新的提示词');
        setSaving(false);
        return;
      }

      const res = await fetch('/api/prompts', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ prompts: updates }),
      });

      if (!res.ok) throw new Error('更新失败');
      const data = await res.json();
      setPrompts(data.prompts);
      const contents: Record<string, string> = {};
      for (const p of data.prompts) {
        contents[p.key] = p.content;
      }
      setEditedContents(contents);
      toast.success(`已更新 ${updates.length} 条提示词`);
    } catch {
      toast.error('更新提示词失败');
    } finally {
      setSaving(false);
    }
  };

  // 恢复单条默认
  const handleResetOne = async (key: string) => {
    try {
      const res = await fetch(`/api/prompts?key=${key}`, { method: 'DELETE' });
      if (!res.ok) throw new Error('恢复失败');
      const data = await res.json();
      setPrompts(prev => prev.map(p => p.key === key ? { ...p, content: data.content, isCustom: false } : p));
      setEditedContents(prev => ({ ...prev, [key]: data.content }));
      toast.success('已恢复为默认提示词');
    } catch {
      toast.error('恢复默认失败');
    }
  };

  // 统计修改数
  const changedCount = Object.entries(editedContents).filter(([key, content]) => {
    const original = prompts.find(p => p.key === key);
    return original && content !== original.content;
  }).length;

  if (loading) {
    return (
      <div className="flex items-center justify-center py-12">
        <RefreshCw className="w-5 h-5 text-neutral-400 animate-spin" />
        <span className="ml-2 text-sm text-neutral-400">加载提示词...</span>
      </div>
    );
  }

  return (
    <div className="space-y-5">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-2xl font-bold text-ink">文案提示词</h2>
          <p className="text-sm text-neutral-500 mt-1">编辑文案规划 5 个部分的系统提示词，修改后一键同步到后端</p>
        </div>
        <button
          className="btn btn-primary flex items-center gap-2"
          onClick={handleUpdateAll}
          disabled={saving || changedCount === 0}
        >
          <Save className="w-4 h-4" />
          {saving ? '更新中...' : changedCount > 0 ? `更新 (${changedCount}条修改)` : '一键更新'}
        </button>
      </div>

      <div className="space-y-3">
        {prompts.map((prompt) => {
          const isExpanded = expandedKeys.has(prompt.key);
          const editedContent = editedContents[prompt.key] ?? prompt.content;
          const hasChanged = editedContent !== prompt.content;

          return (
            <div key={prompt.key} className="border border-line rounded-md overflow-hidden">
              {/* 折叠头部 */}
              <button
                className="w-full flex items-center justify-between px-4 py-3 bg-white hover:bg-neutral-50 transition-colors"
                onClick={() => toggleExpand(prompt.key)}
              >
                <div className="flex items-center gap-3">
                  <span className="text-xs font-bold px-2 py-0.5 bg-moss/10 text-moss rounded">
                    Phase {prompt.phase}
                  </span>
                  <span className="text-sm font-semibold text-ink">{prompt.label}</span>
                  {prompt.isCustom && (
                    <span className="text-[10px] px-1.5 py-0.5 bg-amber-100 text-amber-700 rounded">
                      已自定义
                    </span>
                  )}
                  {hasChanged && (
                    <span className="text-[10px] px-1.5 py-0.5 bg-moss/20 text-moss rounded">
                      已修改
                    </span>
                  )}
                </div>
                <div className="flex items-center gap-2">
                  {prompt.isCustom && (
                    <button
                      className="text-neutral-400 hover:text-ink transition-colors p-1"
                      onClick={(e) => { e.stopPropagation(); handleResetOne(prompt.key); }}
                      title="恢复默认"
                    >
                      <RotateCcw className="w-3.5 h-3.5" />
                    </button>
                  )}
                  {isExpanded ? <ChevronUp className="w-4 h-4 text-neutral-400" /> : <ChevronDown className="w-4 h-4 text-neutral-400" />}
                </div>
              </button>

              {/* 展开内容 */}
              {isExpanded && (
                <div className="border-t border-line p-4 bg-neutral-50">
                  <div className="flex items-center justify-between mb-2">
                    <label className="text-xs font-semibold text-neutral-500 uppercase tracking-wider">
                      系统提示词 (System Prompt)
                    </label>
                    <div className="flex items-center gap-2">
                      <span className="text-[10px] text-neutral-400">
                        {editedContent.length} 字符
                      </span>
                    </div>
                  </div>
                  <textarea
                    className="field text-sm min-h-[200px] font-mono leading-relaxed w-full"
                    value={editedContent}
                    onChange={(e) => handleContentChange(prompt.key, e.target.value)}
                    placeholder="输入提示词内容..."
                  />
                  {hasChanged && (
                    <div className="mt-2 flex items-center justify-between">
                      <span className="text-xs text-moss">此提示词已修改，点击右上角"一键更新"保存</span>
                      <button
                        className="text-xs text-neutral-400 hover:text-ink transition-colors"
                        onClick={() => handleContentChange(prompt.key, prompt.content)}
                      >
                        撤销修改
                      </button>
                    </div>
                  )}
                </div>
              )}
            </div>
          );
        })}
      </div>

      {/* 底部说明 */}
      <div className="panel p-4 bg-moss/5 border-moss/20">
        <div className="flex items-start gap-3">
          <FileText className="w-4 h-4 text-moss shrink-0 mt-0.5" />
          <div className="text-xs text-neutral-600 space-y-1">
            <p className="font-semibold text-ink">提示词说明</p>
            <p>Phase 3a: FABE 用户价值拆解 — 拆解产品能给用户带来的切身好处和利益点，含蓝海市场分析</p>
            <p>Phase 3b: 首屏文案生成 — 基于 FABE 分析，从用户价值角度输出 3 个差异化首屏文案方案</p>
            <p>Phase 3c: 详情页文案生成 — 延续首屏文案方向，按产品资料分配每屏主题和文案</p>
            <p>Phase 3d: 主图文案生成 — 基于核心卖点生成主图文案方案</p>
            <p>Phase 3e: 详情页风格参考 — 为整个详情页确定统一的视觉风格基调</p>
            <p className="text-neutral-400 mt-2">提示词中使用 {'{占位符}'} 的部分会在运行时被实际数据替换</p>
          </div>
        </div>
      </div>
    </div>
  );
}
