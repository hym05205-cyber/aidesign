'use client';

import { useState } from 'react';
import { FileText, Check, Edit3, ChevronDown, ChevronRight, Sparkles, Lock, Palette, RotateCcw, Star, Target, Heart } from 'lucide-react';
import { toast } from 'sonner';
import type { Project, Screen } from '@/lib/types';
import type { CopyPlan, DetailStyleReference, FABEHighlight } from '@/lib/types';

interface CopyPlanPanelProps {
  project: Project;
  screens: Screen[];
  planning: boolean;
  onPlan: () => void;
  onRefresh: () => void;
  locked: boolean;
  onConfirm: (selectedFirstScreen: number, selectedDetailPlan: number, selectedMainImage: number, selectedDetailStyleIndex: number) => void;
  confirming?: boolean;
}

export default function CopyPlanPanel({ project, planning, onPlan, locked, onConfirm, confirming, onRefresh }: CopyPlanPanelProps) {
  const [expandedSection, setExpandedSection] = useState<string | null>('first-screen');
  const [selectedFirstScreen, setSelectedFirstScreen] = useState(0);
  const [selectedDetailPlan, setSelectedDetailPlan] = useState(0);
  const [selectedMainImage, setSelectedMainImage] = useState(0);
  const [selectedDetailStyleIndex, setSelectedDetailStyleIndex] = useState(-1);

  // 修改相关状态
  const [editingKey, setEditingKey] = useState<string | null>(null);
  const [editSuggestion, setEditSuggestion] = useState('');
  const [editLoading, setEditLoading] = useState(false);

  let copyPlan: CopyPlan | null = null;
  try {
    copyPlan = project.copyPlanJson ? JSON.parse(project.copyPlanJson) : null;
  } catch {
    // ignore
  }

  const detailStyleRefs: DetailStyleReference[] = copyPlan?.detailStyleRefs || [];

  // 单项修改
  const handlePartialEdit = async () => {
    if (!editSuggestion.trim() || !project) return;
    setEditLoading(true);
    try {
      const res = await fetch(`/api/projects/${project.id}/copy-plan/partial-edit`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          key: editingKey,
          suggestion: editSuggestion.trim(),
          currentPlan: copyPlan,
        }),
      });
      const data = await res.json();
      if (data.copyPlan) {
        await fetch(`/api/projects/${project.id}`, {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ copyPlanJson: JSON.stringify(data.copyPlan) }),
        });
        toast.success('修改成功');
        onRefresh();
      } else {
        toast.error(data.error || '修改失败');
      }
    } catch {
      toast.error('修改请求失败');
    } finally {
      setEditLoading(false);
      setEditingKey(null);
      setEditSuggestion('');
    }
  };

  const startEdit = (key: string) => {
    setEditingKey(key);
    setEditSuggestion('');
  };

  const cancelEdit = () => {
    setEditingKey(null);
    setEditSuggestion('');
  };

  return (
    <div className="space-y-5">
      {/* 标题区 */}
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-2xl font-bold text-ink">文案规划</h2>
          <p className="text-sm text-neutral-500 mt-1">基于 FABE 框架深度拆解产品，分步生成专业文案方案</p>
        </div>
        <div className="flex items-center gap-3">
          {copyPlan && (
            <button className="btn btn-secondary btn-sm" onClick={onPlan} disabled={planning}>
              <RotateCcw className="w-3.5 h-3.5" />
              {planning ? '重新规划中...' : '重新规划'}
            </button>
          )}
          {!copyPlan && (
            <button className="btn btn-primary" disabled={planning || locked} onClick={onPlan}>
              <Sparkles className="w-4 h-4" />
              {planning ? 'AI 规划中...' : 'AI 规划文案'}
            </button>
          )}
          {locked && (
            <span className="flex items-center gap-1 text-xs text-brass">
              <Lock className="w-3 h-3" />
              需先上传资料
            </span>
          )}
        </div>
      </div>

      {/* 未解锁提示条 */}
      {locked && (
        <div className="bg-brass/8 border border-brass/20 rounded-md px-4 py-2.5 flex items-center gap-2">
          <Lock className="w-4 h-4 text-brass shrink-0" />
          <p className="text-xs text-brass">请先在「上传资料」中填写产品信息，AI 将基于你的资料按 FABE 框架自动规划文案</p>
        </div>
      )}

      {/* 规划中状态 */}
      {planning && (
        <div className="panel p-8 text-center">
          <div className="animate-pulse-subtle">
            <FileText className="w-12 h-12 text-moss mx-auto mb-3" />
          </div>
          <p className="text-sm text-moss font-medium">AI 正在按 FABE 框架深度拆解产品并分步生成文案...</p>
          <p className="text-xs text-neutral-400 mt-2">FABE拆解 → 首屏文案 → 详情页文案 → 主图文案 → 风格参考</p>
          <p className="text-xs text-neutral-400 mt-1">预计需要 30-60 秒</p>
        </div>
      )}

      {/* 空状态 */}
      {!planning && !copyPlan && (
        <div className="grid grid-cols-1 md:grid-cols-5 gap-4">
          <div className="panel p-5 text-center">
            <div className="w-10 h-10 rounded-full bg-moss/10 text-moss flex items-center justify-center mx-auto mb-3 text-lg font-bold">1</div>
            <h4 className="text-sm font-bold text-ink mb-1">FABE 拆解</h4>
            <p className="text-xs text-neutral-500">深度拆解产品卖点</p>
          </div>
          <div className="panel p-5 text-center">
            <div className="w-10 h-10 rounded-full bg-moss/10 text-moss flex items-center justify-center mx-auto mb-3 text-lg font-bold">2</div>
            <h4 className="text-sm font-bold text-ink mb-1">首屏文案</h4>
            <p className="text-xs text-neutral-500">用户价值打动</p>
          </div>
          <div className="panel p-5 text-center">
            <div className="w-10 h-10 rounded-full bg-ink/10 text-ink flex items-center justify-center mx-auto mb-3 text-lg font-bold">3</div>
            <h4 className="text-sm font-bold text-ink mb-1">详情页文案</h4>
            <p className="text-xs text-neutral-500">对应首屏延伸</p>
          </div>
          <div className="panel p-5 text-center">
            <div className="w-10 h-10 rounded-full bg-brass/10 text-brass flex items-center justify-center mx-auto mb-3 text-lg font-bold">4</div>
            <h4 className="text-sm font-bold text-ink mb-1">主图文案</h4>
            <p className="text-xs text-neutral-500">卖点自由发挥</p>
          </div>
          <div className="panel p-5 text-center">
            <div className="w-10 h-10 rounded-full bg-berry/10 text-berry flex items-center justify-center mx-auto mb-3 text-lg font-bold">5</div>
            <h4 className="text-sm font-bold text-ink mb-1">风格参考</h4>
            <p className="text-xs text-neutral-500">产品场景定调</p>
          </div>
        </div>
      )}

      {/* FABE 分析结果 + 各维度方案 */}
      {copyPlan && (
        <>
          {/* FABE 分析 — 增强版 */}
          <div className="panel p-5">
            <button
              className="w-full flex items-center justify-between"
              onClick={() => setExpandedSection(expandedSection === 'fabe' ? null : 'fabe')}
            >
              <div className="flex items-center gap-2">
                <Target className="w-4 h-4 text-moss" />
                <h3 className="text-base font-bold text-ink">FABE 产品拆解</h3>
              </div>
              {expandedSection === 'fabe' ? <ChevronDown className="w-4 h-4 text-neutral-400" /> : <ChevronRight className="w-4 h-4 text-neutral-400" />}
            </button>
            {expandedSection === 'fabe' && (
              <div className="mt-4 space-y-4">
                {/* 核心信息 */}
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <div className="bg-moss/5 border border-moss/15 rounded-md p-3">
                    <p className="text-[10px] font-medium text-moss/70 mb-1">核心价值</p>
                    <p className="text-xs font-semibold text-ink">{copyPlan.fabeAnalysis.summary || '—'}</p>
                  </div>
                  <div className="bg-brass/5 border border-brass/15 rounded-md p-3">
                    <p className="text-[10px] font-medium text-brass/70 mb-1">核心利益点</p>
                    <p className="text-xs font-semibold text-ink">{copyPlan.fabeAnalysis.coreValueProposition || copyPlan.fabeAnalysis.coreSellingPoint || '—'}</p>
                  </div>
                  <div className="bg-berry/5 border border-berry/15 rounded-md p-3">
                    <p className="text-[10px] font-medium text-berry/70 mb-1">目标情绪</p>
                    <p className="text-xs font-semibold text-ink">{copyPlan.fabeAnalysis.targetEmotion || '—'}</p>
                  </div>
                </div>

                {/* 蓝海市场分析 */}
                {copyPlan.fabeAnalysis.blueOceanAnalysis && (
                  <div className="bg-ink/3 border border-ink/10 rounded-md p-3">
                    <p className="text-[10px] font-medium text-ink/60 mb-2">蓝海市场分析</p>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                      {copyPlan.fabeAnalysis.blueOceanAnalysis.marketGap && (
                        <div>
                          <span className="text-[10px] font-medium text-neutral-500">市场空白:</span>
                          <p className="text-xs text-ink">{copyPlan.fabeAnalysis.blueOceanAnalysis.marketGap}</p>
                        </div>
                      )}
                      {copyPlan.fabeAnalysis.blueOceanAnalysis.differentiationDirection && (
                        <div>
                          <span className="text-[10px] font-medium text-neutral-500">差异化方向:</span>
                          <p className="text-xs text-ink">{copyPlan.fabeAnalysis.blueOceanAnalysis.differentiationDirection}</p>
                        </div>
                      )}
                      {copyPlan.fabeAnalysis.blueOceanAnalysis.valueInnovation && (
                        <div>
                          <span className="text-[10px] font-medium text-neutral-500">价值创新:</span>
                          <p className="text-xs text-ink">{copyPlan.fabeAnalysis.blueOceanAnalysis.valueInnovation}</p>
                        </div>
                      )}
                      {copyPlan.fabeAnalysis.blueOceanAnalysis.noncustomerAppeal && (
                        <div>
                          <span className="text-[10px] font-medium text-neutral-500">非客户吸引:</span>
                          <p className="text-xs text-ink">{copyPlan.fabeAnalysis.blueOceanAnalysis.noncustomerAppeal}</p>
                        </div>
                      )}
                    </div>
                  </div>
                )}

                {/* 用户洞察 */}
                {copyPlan.fabeAnalysis.userInsight && (
                  <div className="bg-brass/5 border border-brass/15 rounded-md p-3">
                    <p className="text-[10px] font-medium text-brass/70 mb-1">用户深层洞察</p>
                    <p className="text-xs text-ink">{copyPlan.fabeAnalysis.userInsight}</p>
                  </div>
                )}

                {/* FABE 高亮列表 */}
                {copyPlan.fabeAnalysis.highlights && copyPlan.fabeAnalysis.highlights.length > 0 ? (
                  <div className="space-y-2">
                    <p className="text-xs font-semibold text-neutral-600">产品亮点拆解</p>
                    {copyPlan.fabeAnalysis.highlights.map((h, idx) => (
                      <div key={idx} className={`border rounded-md p-3 ${h.isCoreSellingPoint ? 'border-moss/40 bg-moss/3' : 'border-line'}`}>
                        <div className="flex items-center gap-2 mb-2">
                          <span className={`text-[10px] font-bold px-1.5 py-0.5 rounded ${h.isCoreSellingPoint ? 'bg-moss text-white' : 'bg-neutral-100 text-neutral-600'}`}>
                            {h.isCoreSellingPoint ? '核心' : `#${idx + 1}`}
                          </span>
                        </div>
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                          <div className="text-xs"><span className="text-moss font-medium">F:</span> {h.feature}</div>
                          <div className="text-xs"><span className="text-ink font-medium">A:</span> {h.advantage}</div>
                          <div className="text-xs"><span className="text-brass font-medium">B:</span> {h.benefit}</div>
                          <div className="text-xs"><span className="text-berry font-medium">E:</span> {h.evidence}</div>
                        </div>
                      </div>
                    ))}
                  </div>
                ) : (
                  /* 兼容旧格式 */
                  <div className="mt-4 grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <FABEBlock label="F — 特征 (Features)" items={copyPlan.fabeAnalysis.features || []} color="moss" />
                    <FABEBlock label="A — 优势 (Advantages)" items={copyPlan.fabeAnalysis.advantages || []} color="ink" />
                    <FABEBlock label="B — 利益 (Benefits)" items={copyPlan.fabeAnalysis.benefits || []} color="brass" />
                    <FABEBlock label="E — 证据 (Evidence)" items={copyPlan.fabeAnalysis.evidence || []} color="berry" />
                  </div>
                )}
              </div>
            )}
          </div>

          {/* 首屏文案 */}
          <div className="panel p-5">
            <button
              className="w-full flex items-center justify-between"
              onClick={() => setExpandedSection(expandedSection === 'first-screen' ? null : 'first-screen')}
            >
              <div className="flex items-center gap-2">
                <Star className="w-4 h-4 text-moss" />
                <h3 className="text-base font-bold text-ink">首屏文案</h3>
              </div>
              {expandedSection === 'first-screen' ? <ChevronDown className="w-4 h-4 text-neutral-400" /> : <ChevronRight className="w-4 h-4 text-neutral-400" />}
            </button>
            {expandedSection === 'first-screen' && (
              <div className="mt-4 space-y-3">
                {copyPlan.firstScreenPlans.map((plan, idx) => (
                  <div
                    key={idx}
                    className={`border rounded-md p-4 transition-colors ${
                      selectedFirstScreen === idx ? 'border-moss bg-moss/5' : 'border-line hover:border-neutral-400'
                    }`}
                  >
                    <div className="flex items-center justify-between mb-2">
                      <div
                        className="flex items-center gap-2 cursor-pointer flex-1"
                        onClick={() => setSelectedFirstScreen(idx)}
                      >
                        <span className={`text-xs font-semibold px-2 py-0.5 rounded ${
                          selectedFirstScreen === idx ? 'bg-moss text-white' : 'bg-neutral-100 text-neutral-600'
                        }`}>
                          {plan.planName || `方案 ${String.fromCharCode(65 + idx)}`}
                        </span>
                        {selectedFirstScreen === idx && <Check className="w-4 h-4 text-moss" />}
                      </div>
                      <button
                        className="text-xs text-neutral-400 hover:text-ink flex items-center gap-1 px-2 py-1 rounded hover:bg-neutral-100 transition-colors"
                        onClick={() => startEdit(`first-${idx}`)}
                      >
                        <Edit3 className="w-3 h-3" />
                        修改
                      </button>
                    </div>
                    <div className="cursor-pointer" onClick={() => setSelectedFirstScreen(idx)}>
                      <p className="text-lg font-bold text-ink">{plan.headline}</p>
                      <p className="text-sm text-neutral-600 mt-1">{plan.subheadline}</p>
                      {plan.tagline && (
                        <p className="text-xs text-brass font-medium mt-1 italic">&ldquo;{plan.tagline}&rdquo;</p>
                      )}
                      {plan.bodyCopy && (
                        <p className="text-xs text-neutral-500 mt-1">{plan.bodyCopy}</p>
                      )}
                      {plan.bullets && plan.bullets.length > 0 && (
                        <div className="flex flex-wrap gap-1 mt-2">
                          {plan.bullets.map((b, bIdx) => (
                            <span key={bIdx} className="text-[10px] bg-neutral-100 text-neutral-600 px-1.5 py-0.5 rounded">{b}</span>
                          ))}
                        </div>
                      )}
                      <p className="text-xs text-neutral-400 mt-2 italic">{plan.visualDirection}</p>
                      {plan.targetSellingPoint && (
                        <p className="text-[10px] text-moss mt-1">主打卖点: {plan.targetSellingPoint}</p>
                      )}
                    </div>
                    {editingKey === `first-${idx}` && (
                      <EditBox
                        value={editSuggestion}
                        onChange={setEditSuggestion}
                        onSubmit={handlePartialEdit}
                        onCancel={cancelEdit}
                        loading={editLoading}
                        placeholder="输入修改意见，如：标题改为更有冲击力的表达，突出静音卖点"
                      />
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* 详情页整体风格参考 — 带产品贴合度 */}
          <div className="panel p-5">
            <button
              className="w-full flex items-center justify-between"
              onClick={() => setExpandedSection(expandedSection === 'detail-style' ? null : 'detail-style')}
            >
              <div className="flex items-center gap-2">
                <Palette className="w-4 h-4 text-brass" />
                <h3 className="text-base font-bold text-ink">详情页整体风格参考</h3>
              </div>
              {expandedSection === 'detail-style' ? <ChevronDown className="w-4 h-4 text-neutral-400" /> : <ChevronRight className="w-4 h-4 text-neutral-400" />}
            </button>
            {expandedSection === 'detail-style' && (
              <div className="mt-4 space-y-3">
                <p className="text-xs text-neutral-500 mb-3">
                  每种风格都是根据产品特征动态生成，选择最贴合产品和使用场景的风格方向。
                </p>
                <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                  {detailStyleRefs.map((style, idx) => (
                    <div
                      key={idx}
                      className={`border rounded-md p-4 transition-colors ${
                        selectedDetailStyleIndex === idx ? 'border-brass bg-brass/5' : 'border-line hover:border-neutral-400'
                      }`}
                    >
                      <div className="flex items-center justify-between mb-2">
                        <div
                          className="flex items-center gap-2 cursor-pointer flex-1"
                          onClick={() => setSelectedDetailStyleIndex(selectedDetailStyleIndex === idx ? -1 : idx)}
                        >
                          <span className={`text-xs font-semibold px-2 py-0.5 rounded ${
                            selectedDetailStyleIndex === idx ? 'bg-brass text-white' : 'bg-neutral-100 text-neutral-600'
                          }`}>
                            {style.styleName}
                          </span>
                          {selectedDetailStyleIndex === idx && <Check className="w-4 h-4 text-brass" />}
                        </div>
                        <button
                          className="text-xs text-neutral-400 hover:text-ink flex items-center gap-1 px-1.5 py-1 rounded hover:bg-neutral-100 transition-colors"
                          onClick={() => startEdit(`style-${idx}`)}
                        >
                          <Edit3 className="w-3 h-3" />
                        </button>
                      </div>
                      <div className="cursor-pointer" onClick={() => setSelectedDetailStyleIndex(selectedDetailStyleIndex === idx ? -1 : idx)}>
                        <p className="text-sm text-ink">{style.styleDescription}</p>
                        {/* 产品贴合度 */}
                        {style.productFitReason && (
                          <div className="mt-2">
                            <p className="text-[10px] font-medium text-moss">为什么适合这个产品</p>
                            <p className="text-xs text-neutral-500 mt-0.5">{style.productFitReason}</p>
                          </div>
                        )}
                        {style.scenarioFit && (
                          <div className="mt-1.5">
                            <p className="text-[10px] font-medium text-brass">贴合使用场景</p>
                            <p className="text-xs text-neutral-500 mt-0.5">{style.scenarioFit}</p>
                          </div>
                        )}
                        <p className="text-xs text-neutral-500 mt-2">
                          <span className="font-medium">配色:</span> {style.colorPalette}
                        </p>
                        <p className="text-xs text-neutral-500 mt-1">
                          <span className="font-medium">排版:</span> {style.typographyDirection}
                        </p>
                        <div className="flex flex-wrap gap-1 mt-2">
                          {(Array.isArray(style.visualKeywords) ? style.visualKeywords : (style.visualKeywords || '').split(/[、,，]/)).filter(Boolean).map((kw: string, kIdx: number) => (
                            <span key={kIdx} className="text-[10px] bg-brass/10 text-brass px-1.5 py-0.5 rounded">
                              {kw.trim()}
                            </span>
                          ))}
                        </div>
                      </div>
                      {editingKey === `style-${idx}` && (
                        <EditBox
                          value={editSuggestion}
                          onChange={setEditSuggestion}
                          onSubmit={handlePartialEdit}
                          onCancel={cancelEdit}
                          loading={editLoading}
                          placeholder="输入修改意见，如：配色改为蓝色系，更加科技感"
                        />
                      )}
                    </div>
                  ))}
                </div>
                {/* 不选风格的选项 */}
                <div
                  className={`border rounded-md p-3 cursor-pointer transition-colors text-center ${
                    selectedDetailStyleIndex === -1 ? 'border-moss bg-moss/5' : 'border-line hover:border-neutral-400'
                  }`}
                  onClick={() => setSelectedDetailStyleIndex(-1)}
                >
                  <span className={`text-xs font-medium ${
                    selectedDetailStyleIndex === -1 ? 'text-moss' : 'text-neutral-500'
                  }`}>
                    {selectedDetailStyleIndex === -1 ? '✓ ' : ''}不选择，在生图工作台中选择风格模板
                  </span>
                </div>
              </div>
            )}
          </div>

          {/* 详情页文案 — 对应首屏风格延伸 */}
          <div className="panel p-5">
            <button
              className="w-full flex items-center justify-between"
              onClick={() => setExpandedSection(expandedSection === 'detail' ? null : 'detail')}
            >
              <h3 className="text-base font-bold text-ink">详情页文案</h3>
              {expandedSection === 'detail' ? <ChevronDown className="w-4 h-4 text-neutral-400" /> : <ChevronRight className="w-4 h-4 text-neutral-400" />}
            </button>
            {expandedSection === 'detail' && (
              <div className="mt-4">
                {/* 方案切换 */}
                <div className="flex gap-2 mb-4">
                  {(copyPlan.detailScreenPlans || []).map((plan, idx) => {
                    const planName = (plan as Array<{planName?: string}>)[0]?.planName || `方案 ${String.fromCharCode(65 + idx)}`;
                    return (
                      <div key={idx} className="flex items-center gap-1">
                        <button
                          className={`px-3 py-1.5 rounded-md text-xs font-medium transition-colors ${
                            selectedDetailPlan === idx ? 'bg-ink text-white' : 'bg-neutral-100 text-neutral-600 hover:bg-neutral-200'
                          }`}
                          onClick={() => setSelectedDetailPlan(idx)}
                        >
                          {planName}
                        </button>
                        <button
                          className="text-neutral-400 hover:text-ink p-1 rounded hover:bg-neutral-100 transition-colors"
                          onClick={() => startEdit(`detail-plan-${idx}`)}
                          title="修改此方案"
                        >
                          <Edit3 className="w-3 h-3" />
                        </button>
                      </div>
                    );
                  })}
                </div>

                {/* 修改整个方案的编辑框 */}
                {editingKey?.startsWith('detail-plan-') && (
                  <div className="mb-4">
                    <EditBox
                      value={editSuggestion}
                      onChange={setEditSuggestion}
                      onSubmit={handlePartialEdit}
                      onCancel={cancelEdit}
                      loading={editLoading}
                      placeholder="输入修改意见，如：第二屏文案太生硬，改得更口语化"
                    />
                  </div>
                )}

                {/* 每屏文案 */}
                <div className="space-y-2">
                  {(copyPlan.detailScreenPlans[selectedDetailPlan] || []).map((screen, sIdx) => (
                    <div key={sIdx} className="border border-line rounded-md p-3">
                      <div className="flex items-center justify-between mb-2">
                        <div className="flex items-center gap-2">
                          <span className="w-5 h-5 rounded-full bg-ink text-white text-[10px] flex items-center justify-center font-bold">
                            {sIdx + 2}
                          </span>
                          <span className="text-sm font-medium text-ink">{screen.title}</span>
                        </div>
                        <button
                          className="text-xs text-neutral-400 hover:text-ink flex items-center gap-1 px-2 py-1 rounded hover:bg-neutral-100 transition-colors"
                          onClick={() => startEdit(`detail-screen-${selectedDetailPlan}-${sIdx}`)}
                        >
                          <Edit3 className="w-3 h-3" />
                          修改
                        </button>
                      </div>
                      <p className="text-sm font-semibold text-ink">{screen.headline}</p>
                      {screen.subheadline && (
                        <p className="text-xs text-neutral-500 mt-0.5">{screen.subheadline}</p>
                      )}
                      <p className="text-xs text-neutral-600 mt-1">{screen.bodyCopy}</p>
                      {screen.bullets.length > 0 && (
                        <div className="flex flex-wrap gap-1 mt-2">
                          {screen.bullets.map((b, bIdx) => (
                            <span key={bIdx} className="text-[10px] bg-neutral-100 text-neutral-600 px-1.5 py-0.5 rounded">
                              {b}
                            </span>
                          ))}
                        </div>
                      )}
                      <p className="text-[10px] text-neutral-400 mt-2 italic">{screen.visualStrategy}</p>
                      {screen.sceneHint && (
                        <p className="text-[10px] text-neutral-400 mt-0.5">场景: {screen.sceneHint}</p>
                      )}
                      {editingKey === `detail-screen-${selectedDetailPlan}-${sIdx}` && (
                        <EditBox
                          value={editSuggestion}
                          onChange={setEditSuggestion}
                          onSubmit={handlePartialEdit}
                          onCancel={cancelEdit}
                          loading={editLoading}
                          placeholder="输入修改意见，如：标题改为突出静音效果"
                        />
                      )}
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>

          {/* 主图文案 */}
          <div className="panel p-5">
            <button
              className="w-full flex items-center justify-between"
              onClick={() => setExpandedSection(expandedSection === 'main-image' ? null : 'main-image')}
            >
              <div className="flex items-center gap-2">
                <Heart className="w-4 h-4 text-berry" />
                <h3 className="text-base font-bold text-ink">主图文案</h3>
              </div>
              {expandedSection === 'main-image' ? <ChevronDown className="w-4 h-4 text-neutral-400" /> : <ChevronRight className="w-4 h-4 text-neutral-400" />}
            </button>
            {expandedSection === 'main-image' && (
              <div className="mt-4 space-y-3">
                {copyPlan.mainImagePlans.map((plan, idx) => (
                  <div
                    key={idx}
                    className={`border rounded-md p-4 transition-colors ${
                      selectedMainImage === idx ? 'border-moss bg-moss/5' : 'border-line hover:border-neutral-400'
                    }`}
                  >
                    <div className="flex items-center justify-between mb-2">
                      <div
                        className="flex items-center gap-2 cursor-pointer flex-1"
                        onClick={() => setSelectedMainImage(idx)}
                      >
                        <span className={`text-xs font-semibold px-2 py-0.5 rounded ${
                          selectedMainImage === idx ? 'bg-moss text-white' : 'bg-neutral-100 text-neutral-600'
                        }`}>
                          {plan.planName || `参考 ${idx + 1}`}
                        </span>
                        {selectedMainImage === idx && <Check className="w-4 h-4 text-moss" />}
                      </div>
                      <button
                        className="text-xs text-neutral-400 hover:text-ink flex items-center gap-1 px-2 py-1 rounded hover:bg-neutral-100 transition-colors"
                        onClick={() => startEdit(`main-${idx}`)}
                      >
                        <Edit3 className="w-3 h-3" />
                        修改
                      </button>
                    </div>
                    <div className="cursor-pointer" onClick={() => setSelectedMainImage(idx)}>
                      <p className="text-base font-bold text-ink">{plan.mainTitle}</p>
                      <p className="text-sm text-neutral-600 mt-1">{plan.subTitle}</p>
                      <p className="text-xs text-neutral-400 mt-2 italic">{plan.visualSuggestion}</p>
                      {plan.bgColor && (
                        <p className="text-[10px] text-neutral-400 mt-1">背景: {plan.bgColor}</p>
                      )}
                      {plan.targetSellingPoint && (
                        <p className="text-[10px] text-moss mt-1">主打卖点: {plan.targetSellingPoint}</p>
                      )}
                      {plan.whyUserWouldClick && (
                        <p className="text-[10px] text-brass mt-1">用户点击理由: {plan.whyUserWouldClick}</p>
                      )}
                    </div>
                    {editingKey === `main-${idx}` && (
                      <EditBox
                        value={editSuggestion}
                        onChange={setEditSuggestion}
                        onSubmit={handlePartialEdit}
                        onCancel={cancelEdit}
                        loading={editLoading}
                        placeholder="输入修改意见，如：主标题改为突出促销感"
                      />
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* 确认按钮 */}
          <div className="flex items-center gap-3">
            <button
              className="btn btn-primary"
              disabled={confirming}
              onClick={() => onConfirm(selectedFirstScreen, selectedDetailPlan, selectedMainImage, selectedDetailStyleIndex)}
            >
              {confirming ? (
                <>
                  <div className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                  确认中...
                </>
              ) : (
                <>
                  <Check className="w-4 h-4" />
                  确认文案方案，进入生图
                </>
              )}
            </button>
          </div>
        </>
      )}
    </div>
  );
}

/* ============ 修改意见输入框 ============ */
function EditBox({ value, onChange, onSubmit, onCancel, loading, placeholder }: {
  value: string;
  onChange: (v: string) => void;
  onSubmit: () => void;
  onCancel: () => void;
  loading: boolean;
  placeholder: string;
}) {
  return (
    <div className="mt-3 border border-moss/20 rounded-md bg-moss/3 p-3">
      <textarea
        className="w-full text-xs border border-line rounded px-2.5 py-2 resize-none focus:outline-none focus:border-moss bg-white"
        rows={2}
        placeholder={placeholder}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        disabled={loading}
      />
      <div className="flex items-center gap-2 mt-2">
        <button
          className="btn btn-primary btn-sm text-[11px] py-1 px-3"
          disabled={loading || !value.trim()}
          onClick={onSubmit}
        >
          {loading ? (
            <><div className="w-3 h-3 border-2 border-white/30 border-t-white rounded-full animate-spin" /> AI 修改中</>
          ) : (
            <><Sparkles className="w-3 h-3" /> 提交修改</>
          )}
        </button>
        <button
          className="text-xs text-neutral-400 hover:text-neutral-600 px-2 py-1"
          onClick={onCancel}
          disabled={loading}
        >
          取消
        </button>
      </div>
    </div>
  );
}

function FABEBlock({ label, items, color }: { label: string; items: string[]; color: string }) {
  const colorMap: Record<string, string> = {
    moss: 'bg-moss/10 text-moss border-moss/20',
    ink: 'bg-ink/10 text-ink border-ink/20',
    brass: 'bg-brass/10 text-brass border-brass/20',
    berry: 'bg-berry/10 text-berry border-berry/20',
  };
  return (
    <div>
      <p className="text-xs font-semibold text-neutral-600 mb-2">{label}</p>
      <div className="space-y-1.5">
        {items.map((item, idx) => (
          <div key={idx} className={`text-xs px-2.5 py-1.5 rounded-md border ${colorMap[color] || 'bg-neutral-50 text-neutral-600 border-neutral-200'}`}>
            {item}
          </div>
        ))}
      </div>
    </div>
  );
}
