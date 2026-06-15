'use client';

import { useState, useRef, useCallback, useEffect } from 'react';
import {
  ImageIcon, WandSparkles, RotateCcw, Check,
  Palette, Lock, X, ZoomIn, Download, UploadCloud,
  Package, Users, UserCircle, ImageIcon as RefImageIcon,
  Layers, Loader2, Plus,
} from 'lucide-react';
import { toast } from 'sonner';
import type { Project, Screen, DetailStyleReference, ImageSizeOption, Asset, ScreenReferenceOptions } from '@/lib/types';
import { IMAGE_SIZE_PRESETS } from '@/lib/types';
import { STYLE_TEMPLATES } from '@/lib/templates';

interface GeneratePanelProps {
  project: Project;
  screens: Screen[];
  assets: Asset[];
  onGenerate: (screenIndex: number, instruction?: string, customSize?: { width: number; height: number }, referenceOptions?: ScreenReferenceOptions, customReferencePath?: string | null) => void;
  onApproveFirstScreen: () => void;
  onApproveScreen: (screenIndex: number) => void;
  generating: boolean;
  locked: boolean;
  onApplyTemplate: (templateId: string) => void;
  styleScening: boolean;
  onRefresh: () => void;
}

function SizeSelector({ selectedSize, onChange }: { selectedSize: ImageSizeOption; onChange: (size: ImageSizeOption) => void }) {
  const qualities = ['1k', '2k', '4k'] as const;
  const ratios = ['1:1', '16:9', '9:16'] as const;
  const qualityLabels: Record<string, string> = { '1k': '1K', '2k': '2K', '4k': '4K' };
  return (
    <div className="space-y-2">
      <div className="text-xs text-[#737373] font-medium">图片尺寸</div>
      <div className="flex gap-2 items-center flex-wrap">
        {qualities.map((q) => (
          <button key={q} className={`px-2.5 py-1 text-xs rounded-md border transition-colors ${selectedSize.quality === q ? 'bg-[#51634d] text-white border-[#51634d]' : 'bg-white text-[#525252] border-[#e5e5e5] hover:border-[#a3a3a3]'}`} onClick={() => { const preset = IMAGE_SIZE_PRESETS.find((p) => p.quality === q && p.ratio === selectedSize.ratio); if (preset) onChange(preset); }}>
            {qualityLabels[q]}
          </button>
        ))}
        <span className="text-[#d4d4d4] mx-1">|</span>
        {ratios.map((r) => (
          <button key={r} className={`px-2.5 py-1 text-xs rounded-md border transition-colors ${selectedSize.ratio === r ? 'bg-[#51634d] text-white border-[#51634d]' : 'bg-white text-[#525252] border-[#e5e5e5] hover:border-[#a3a3a3]'}`} onClick={() => { const preset = IMAGE_SIZE_PRESETS.find((p) => p.quality === selectedSize.quality && p.ratio === r); if (preset) onChange(preset); }}>
            {r}
          </button>
        ))}
      </div>
      <div className="text-xs text-[#a3a3a3]">{selectedSize.width} × {selectedSize.height}</div>
    </div>
  );
}

function FirstScreenTab({
  firstScreen, project, generating, locked,
  instruction, setInstruction, showInstruction, setShowInstruction,
  selectedSize, setSelectedSize, copyPlan,
  onGenerate, onApproveFirstScreen, setLightboxImage, onRefresh,
  packagingAssets, competitorAssets, modelAssets,
  hasAnyReference, screenRefs, updateScreenRef,
  customRefs, setCustomRefs, customRefInputRef,
  uploadingRefForScreen, handleCustomRefUpload,
}: {
  firstScreen: Screen; project: Project; generating: boolean; locked: boolean;
  instruction: string; setInstruction: (s: string) => void;
  showInstruction: boolean; setShowInstruction: (b: boolean) => void;
  selectedSize: ImageSizeOption; setSelectedSize: (s: ImageSizeOption) => void;
  copyPlan: { firstScreenPlans?: { headline: string }[]; detailScreenPlans?: { planName?: string }[][]; mainImageRefs?: { title: string }[]; selectedDetailStyleIndex?: number; detailStyleRefs?: DetailStyleReference[] } | null;
  onGenerate: (screenIndex: number, instruction?: string, customSize?: { width: number; height: number }, referenceOptions?: ScreenReferenceOptions, customReferencePath?: string | null) => void;
  onApproveFirstScreen: () => void; setLightboxImage: (s: string | null) => void;
  onRefresh: () => void;
  packagingAssets: Asset[]; competitorAssets: Asset[]; modelAssets: Asset[];
  hasAnyReference: boolean; screenRefs: Record<number, ScreenReferenceOptions>; updateScreenRef: (idx: number, updates: Partial<ScreenReferenceOptions>) => void;
  customRefs: Record<number, string | null>; setCustomRefs: (refs: Record<number, string | null>) => void;
  customRefInputRef: React.RefObject<HTMLInputElement | null>; uploadingRefForScreen: number | null; handleCustomRefUpload: (screenIndex: number, files: FileList | null) => void;
}) {
  return (
    <div className="flex gap-5">
      <div className="flex-1 min-w-0">
        <div className="panel p-4">
          <div className="flex items-center justify-between mb-3">
            <h4 className="text-sm font-bold text-ink">首屏预览</h4>
            {firstScreen.status && firstScreen.status !== 'DRAFT' && <StatusBadge status={firstScreen.status} />}
            {project.firstScreenApproved && <span className="text-[10px] px-1.5 py-0.5 rounded font-semibold bg-moss/10 text-moss">已确认</span>}
          </div>
          <div className="grid grid-cols-2 gap-3 mb-4">
            <ImagePreviewBox label="文案版" imageUrl={firstScreen.cleanImagePath || null} aspectRatio={project.aspectRatio} saveName={`${project.productName}_首屏_文案版.png`} onClick={() => setLightboxImage(firstScreen.cleanImagePath || null)} />
            <ImagePreviewBox label="无文案版" imageUrl={firstScreen.cleanImagePathNoText || null} aspectRatio={project.aspectRatio} saveName={`${project.productName}_首屏_无文案版.png`} onClick={() => setLightboxImage(firstScreen.cleanImagePathNoText || null)} />
          </div>

          <ReferenceSelector
            screenIndex={firstScreen.index}
            packagingAssets={packagingAssets}
            competitorAssets={competitorAssets}
            modelAssets={modelAssets}
            hasAnyReference={hasAnyReference}
            screenRefs={screenRefs}
            updateScreenRef={updateScreenRef}
            customRefs={customRefs}
            setCustomRefs={setCustomRefs}
            customRefInputRef={customRefInputRef}
            uploadingRefForScreen={uploadingRefForScreen}
            handleCustomRefUpload={handleCustomRefUpload}
          />

          <SizeSelector selectedSize={selectedSize} onChange={setSelectedSize} />

          <div className="flex gap-2 flex-wrap mt-3">
            <button className="btn btn-primary btn-sm" disabled={generating || locked} onClick={() => { setInstruction(''); setShowInstruction(false); onGenerate(firstScreen.index, undefined, { width: selectedSize.width, height: selectedSize.height }, screenRefs[firstScreen.index], customRefs[firstScreen.index] || null); }}>
              <WandSparkles className="w-3.5 h-3.5" />
              {generating ? '生成中...' : firstScreen.cleanImagePath ? '重新生成' : '生成图片'}
            </button>
            {firstScreen.cleanImagePath && (
              <button className="btn btn-secondary btn-sm" disabled={generating || locked} onClick={() => setShowInstruction(!showInstruction)}>
                <RotateCcw className="w-3.5 h-3.5" /> 修改重出
              </button>
            )}
            {!project.firstScreenApproved && firstScreen.cleanImagePath && (
              <button className="btn btn-secondary btn-sm" onClick={onApproveFirstScreen}>
                <Check className="w-3.5 h-3.5" /> 确认首屏
              </button>
            )}
          </div>

          {showInstruction && (
            <div className="mt-3 space-y-2">
              <textarea className="field min-h-[60px]" placeholder="描述你希望修改的方向..." value={instruction} onChange={(e) => setInstruction(e.target.value)} />
              <button className="btn btn-primary btn-sm" disabled={generating || !instruction.trim()} onClick={() => onGenerate(firstScreen.index, instruction, { width: selectedSize.width, height: selectedSize.height }, screenRefs[firstScreen.index], customRefs[firstScreen.index] || null)}>
                <WandSparkles className="w-3.5 h-3.5" /> 按修改意见重新生成
              </button>
            </div>
          )}
        </div>
      </div>
      <div className="w-[320px] shrink-0 space-y-4">
        <ScreenCopyPanel screen={firstScreen} copyPlan={copyPlan} activeTab="first-screen" />
        <PromptEditorPanel screen={firstScreen} locked={locked} projectId={project.id} onRefresh={onRefresh} />
      </div>
    </div>
  );
}

export default function GeneratePanel({
  project, screens, assets, onGenerate, onApproveFirstScreen, onApproveScreen,
  generating, locked, onApplyTemplate, styleScening, onRefresh,
}: GeneratePanelProps) {
  const [selectedSize, setSelectedSize] = useState<ImageSizeOption>(IMAGE_SIZE_PRESETS[2]);
  const [selectedDetailScreen, setSelectedDetailScreen] = useState<number>(2);
  const [instruction, setInstruction] = useState('');
  const [showInstruction, setShowInstruction] = useState(false);
  const [showTemplateDetail, setShowTemplateDetail] = useState<string | null>(null);
  const [lightboxImage, setLightboxImage] = useState<string | null>(null);

  // 每张屏的参考图选项
  const [screenRefs, setScreenRefs] = useState<Record<number, ScreenReferenceOptions>>({});
  // 每张屏的自定义参考图路径
  const [customRefs, setCustomRefs] = useState<Record<number, string | null>>({});

  // 按类型分类资产
  const productAssets = assets.filter(a => a.type === 'PRODUCT_VIEW' || a.type === 'DETAIL' || a.type === 'OTHER');
  const packagingAssets = assets.filter(a => a.type === 'PACKAGING');
  const competitorAssets = assets.filter(a => a.type === 'COMPETITOR');
  const modelAssets = assets.filter(a => a.type === 'MODEL_REFERENCE');

  const firstScreen = screens.find((s) => s.screenType === 'FIRST_SCREEN') || screens[0];
  const detailScreens = screens.filter((s) => s.screenType === 'DETAIL_SCREEN');
  const mainImageScreen = screens.find((s) => s.screenType === 'MAIN_IMAGE') || (screens.length > 1 ? screens[screens.length - 1] : undefined);
  const currentTemplate = STYLE_TEMPLATES.find((t) => t.id === project.currentTemplateId);

  let copyPlan: { firstScreenPlans?: { headline: string }[]; detailScreenPlans?: { planName?: string }[][]; mainImageRefs?: { title: string }[]; selectedDetailStyleIndex?: number; detailStyleRefs?: DetailStyleReference[] } | null = null;
  try { copyPlan = project.copyPlanJson ? JSON.parse(project.copyPlanJson) : null; } catch { /* ignore */ }

  const hasPackaging = packagingAssets.length > 0;
  const hasCompetitor = competitorAssets.length > 0;
  const hasModel = modelAssets.length > 0;
  const hasAnyReference = hasPackaging || hasCompetitor || hasModel;

  // 更新某张屏的参考图选项
  const updateScreenRef = (screenIndex: number, updates: Partial<ScreenReferenceOptions>) => {
    setScreenRefs(prev => ({
      ...prev,
      [screenIndex]: { ...(prev[screenIndex] || {}), ...updates },
    }));
  };

  // 自定义参考图上传
  const customRefInputRef = useRef<HTMLInputElement>(null);
  const [uploadingRefForScreen, setUploadingRefForScreen] = useState<number | null>(null);
  const handleCustomRefUpload = async (screenIndex: number, files: FileList | null) => {
    if (!files || files.length === 0) return;
    setUploadingRefForScreen(screenIndex);
    try {
      const formData = new FormData();
      formData.append('files', files[0]);
      formData.append('assetType', 'OTHER');
      const res = await fetch(`/api/projects/${project.id}/upload`, { method: 'POST', body: formData });
      if (!res.ok) throw new Error('上传失败');
      const data = await res.json();
      const uploadedPath = data.assets?.[0]?.path || null;
      setCustomRefs(prev => ({ ...prev, [screenIndex]: uploadedPath }));
      toast.success('参考图已上传');
    } catch {
      toast.error('参考图上传失败');
    } finally {
      setUploadingRefForScreen(null);
    }
  };

  return (
    <div className="space-y-5">
      {/* 标题区 */}
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-2xl font-bold text-ink">生图工作台</h2>
          <p className="text-sm text-neutral-500 mt-1">选择文案和风格 → 生成图片</p>
        </div>
        {locked && (
          <span className="flex items-center gap-1 text-xs text-brass">
            <Lock className="w-3 h-3" />
            需先完成文案规划
          </span>
        )}
      </div>

      {locked && (
        <div className="bg-brass/8 border border-brass/20 rounded-md px-4 py-2.5 flex items-center gap-2">
          <Lock className="w-4 h-4 text-brass shrink-0" />
          <p className="text-xs text-brass">请先在「文案规划」中确认文案方案，然后即可开始生图</p>
        </div>
      )}

      <DIYDesignMode
          project={project}
          screens={screens}
          assets={assets}
          firstScreen={firstScreen}
          detailScreens={detailScreens}
          mainImageScreen={mainImageScreen}
          copyPlan={copyPlan}
          currentTemplate={currentTemplate}
          generating={generating}
          locked={locked}
          onGenerate={onGenerate}
          onApproveFirstScreen={onApproveFirstScreen}
          onApproveScreen={onApproveScreen}
          onApplyTemplate={onApplyTemplate}
          styleScening={styleScening}
          onRefresh={onRefresh}
          selectedSize={selectedSize}
          setSelectedSize={setSelectedSize}
          instruction={instruction}
          setInstruction={setInstruction}
          showInstruction={showInstruction}
          setShowInstruction={setShowInstruction}
          selectedDetailScreen={selectedDetailScreen}
          setSelectedDetailScreen={setSelectedDetailScreen}
          showTemplateDetail={showTemplateDetail}
          setShowTemplateDetail={setShowTemplateDetail}
          setLightboxImage={setLightboxImage}
          // 参考图相关
          packagingAssets={packagingAssets}
          competitorAssets={competitorAssets}
          modelAssets={modelAssets}
          hasAnyReference={hasAnyReference}
          screenRefs={screenRefs}
          updateScreenRef={updateScreenRef}
          customRefs={customRefs}
          setCustomRefs={setCustomRefs}
          customRefInputRef={customRefInputRef}
          uploadingRefForScreen={uploadingRefForScreen}
          handleCustomRefUpload={handleCustomRefUpload}
        />

      {/* 图片放大弹窗 */}
      {lightboxImage && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80" onClick={() => setLightboxImage(null)}>
          <div className="relative max-w-[90vw] max-h-[90vh]">
            <button className="absolute -top-3 -right-3 w-8 h-8 rounded-full bg-white shadow-md flex items-center justify-center hover:bg-neutral-100 z-10" onClick={() => setLightboxImage(null)}>
              <X className="w-4 h-4 text-neutral-600" />
            </button>
            <img src={lightboxImage} alt="放大预览" className="max-w-[90vw] max-h-[90vh] object-contain rounded-lg shadow-2xl" onClick={(e) => e.stopPropagation()} />
            <button
              className="absolute bottom-4 left-1/2 -translate-x-1/2 inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-white shadow-lg text-sm font-medium text-ink hover:bg-neutral-50 transition-colors"
              onClick={(e) => { e.stopPropagation(); downloadImage(lightboxImage, `电商生图_${Date.now()}.png`); }}
            >
              <Download className="w-4 h-4 text-moss" />
              保存到本地
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

/* ============================================================
   DIY 设计模式
   ============================================================ */

function DIYDesignMode({
  project, screens, assets, firstScreen, detailScreens, mainImageScreen,
  copyPlan, currentTemplate, generating, locked,
  onGenerate, onApproveFirstScreen, onApproveScreen,
  onApplyTemplate, styleScening, onRefresh,
  selectedSize, setSelectedSize,
  instruction, setInstruction, showInstruction, setShowInstruction,
  selectedDetailScreen, setSelectedDetailScreen,
  showTemplateDetail, setShowTemplateDetail,
  setLightboxImage,
  packagingAssets, competitorAssets, modelAssets,
  hasAnyReference, screenRefs, updateScreenRef,
  customRefs, setCustomRefs,
  customRefInputRef, uploadingRefForScreen, handleCustomRefUpload,
}: {
  project: Project; screens: Screen[]; assets: Asset[];
  firstScreen: Screen | undefined; detailScreens: Screen[]; mainImageScreen: Screen | undefined;
  copyPlan: { firstScreenPlans?: { headline: string }[]; detailScreenPlans?: { planName?: string }[][]; mainImageRefs?: { title: string }[]; selectedDetailStyleIndex?: number; detailStyleRefs?: DetailStyleReference[] } | null;
  currentTemplate: typeof STYLE_TEMPLATES[number] | undefined;
  generating: boolean; locked: boolean;
  onGenerate: (screenIndex: number, instruction?: string, customSize?: { width: number; height: number }, referenceOptions?: ScreenReferenceOptions, customReferencePath?: string | null) => void;
  onApproveFirstScreen: () => void; onApproveScreen: (screenIndex: number) => void;
  onApplyTemplate: (templateId: string) => void; styleScening: boolean; onRefresh: () => void;
  selectedSize: ImageSizeOption; setSelectedSize: (s: ImageSizeOption) => void;
  instruction: string; setInstruction: (s: string) => void;
  showInstruction: boolean; setShowInstruction: (b: boolean) => void;
  selectedDetailScreen: number; setSelectedDetailScreen: (n: number) => void;
  showTemplateDetail: string | null; setShowTemplateDetail: (s: string | null) => void;
  setLightboxImage: (s: string | null) => void;
  packagingAssets: Asset[]; competitorAssets: Asset[]; modelAssets: Asset[];
  hasAnyReference: boolean;
  screenRefs: Record<number, ScreenReferenceOptions>; updateScreenRef: (idx: number, updates: Partial<ScreenReferenceOptions>) => void;
  customRefs: Record<number, string | null>; setCustomRefs: (refs: Record<number, string | null>) => void;
  customRefInputRef: React.RefObject<HTMLInputElement | null>; uploadingRefForScreen: number | null; handleCustomRefUpload: (screenIndex: number, files: FileList | null) => void;
}) {
  const [activeTab, setActiveTab] = useState<'first-screen' | 'detail' | 'main-image'>('first-screen');
  const [editingPrompt, setEditingPrompt] = useState(false);
  const [promptDraft, setPromptDraft] = useState('');

  const hasDetailStyleSelected = copyPlan && typeof copyPlan.selectedDetailStyleIndex === 'number' && copyPlan.selectedDetailStyleIndex >= 0;
  const selectedStyleRef = hasDetailStyleSelected && copyPlan?.detailStyleRefs?.[copyPlan.selectedDetailStyleIndex as number];

  const tabs: { key: 'first-screen' | 'detail' | 'main-image'; label: string; locked: boolean }[] = [
    { key: 'first-screen', label: '首屏图', locked: false },
    { key: 'detail', label: '详情页', locked: !project.firstScreenApproved },
    { key: 'main-image', label: '主图', locked: !project.firstScreenApproved },
  ];

  const currentScreen = activeTab === 'first-screen' ? firstScreen : activeTab === 'detail' ? screens.find(s => s.index === selectedDetailScreen) : mainImageScreen;

  // 生成时带上参考图选项
  const handleGenerateWithRefs = (screenIndex: number, instr?: string, size?: { width: number; height: number }) => {
    onGenerate(screenIndex, instr, size, screenRefs[screenIndex], customRefs[screenIndex] || null);
  };

  return (
    <>
      {/* 风格模板选择区 */}
      {(() => (
        <div className="panel p-5">
          <div className="flex items-center gap-2 mb-4">
            <Palette className="w-4 h-4 text-moss" />
            <h4 className="text-sm font-bold text-ink">选择风格模板</h4>
            {hasDetailStyleSelected ? (
              <span className="text-xs px-2 py-0.5 rounded-full bg-brass/10 text-brass font-medium">已在文案规划中选择风格</span>
            ) : currentTemplate ? (
              <span className="text-xs px-2 py-0.5 rounded-full bg-moss/10 text-moss font-medium">当前: {currentTemplate.name}</span>
            ) : null}
          </div>
          {hasDetailStyleSelected && selectedStyleRef ? (
            <div className="bg-brass/5 border border-brass/20 rounded-md p-3">
              <div className="flex items-center gap-2 mb-2">
                <span className="text-xs font-bold text-brass">已选风格参考</span>
                <span className="text-sm font-bold text-ink">{selectedStyleRef.styleName || '风格方案'}</span>
              </div>
              <div className="space-y-1.5 text-xs text-neutral-600">
                {selectedStyleRef.sceneDetail && <p><span className="font-medium text-neutral-700">场景：</span>{selectedStyleRef.sceneDetail}</p>}
                {selectedStyleRef.colorPalette && <p><span className="font-medium text-neutral-700">配色：</span>{selectedStyleRef.colorPalette}</p>}
                {selectedStyleRef.atmosphere && <p><span className="font-medium text-neutral-700">氛围：</span>{selectedStyleRef.atmosphere}</p>}
              </div>
            </div>
          ) : (
            <div className="flex flex-wrap gap-2">
              {STYLE_TEMPLATES.map((t) => {
                const isActive = project.currentTemplateId === t.id;
                return (
                  <button key={t.id} className={`inline-flex items-center gap-1.5 px-4 py-2 rounded-md text-sm font-medium transition-all border ${isActive ? 'bg-moss text-white border-moss shadow-sm' : 'bg-white text-neutral-700 border-line hover:border-moss hover:text-moss'}`} onClick={() => { onApplyTemplate(t.id); setShowTemplateDetail(isActive && showTemplateDetail === t.id ? null : t.id); }} disabled={styleScening}>
                    {isActive && <Check className="w-3.5 h-3.5" />}
                    {t.name}
                  </button>
                );
              })}
            </div>
          )}
        </div>
      ))()}

      {/* 产品参考图 */}
      {assets.length > 0 && (
        <div className="panel p-4">
          <h4 className="text-sm font-bold text-ink mb-3">产品参考图（已同步到生图）</h4>
          <div className="flex gap-2 overflow-x-auto pb-1">
            {assets.filter(a => a.type === 'PRODUCT_VIEW' || a.type === 'DETAIL').map((asset) => (
              <div key={asset.id} className="shrink-0 w-16 h-16 border border-line rounded-md overflow-hidden bg-neutral-50">
                <img src={asset.path} alt={asset.filename} className="w-full h-full object-contain" />
              </div>
            ))}
          </div>
        </div>
      )}

      {/* 三 Tab 切换 */}
      <div className="flex gap-1 bg-neutral-100 rounded-md p-1">
        {tabs.map((tab) => (
          <button key={tab.key} className={`flex-1 flex items-center justify-center gap-1.5 py-2 rounded-md text-sm font-medium transition-all ${activeTab === tab.key ? 'bg-white text-ink shadow-sm' : 'text-neutral-500 hover:text-neutral-700'}`} onClick={() => setActiveTab(tab.key)}>
            {tab.label}
            {tab.locked && <Lock className="w-3 h-3 text-brass" />}
          </button>
        ))}
      </div>

      {/* ====== 首屏图 Tab ====== */}
      {activeTab === 'first-screen' && (
        firstScreen ? (
          <FirstScreenTab
            firstScreen={firstScreen}
            project={project}
            generating={generating}
            locked={locked}
            instruction={instruction}
            setInstruction={setInstruction}
            showInstruction={showInstruction}
            setShowInstruction={setShowInstruction}
            selectedSize={selectedSize}
            setSelectedSize={setSelectedSize}
            copyPlan={copyPlan}
            onGenerate={handleGenerateWithRefs}
            onApproveFirstScreen={onApproveFirstScreen}
            setLightboxImage={setLightboxImage}
            onRefresh={onRefresh}
            packagingAssets={packagingAssets}
            competitorAssets={competitorAssets}
            modelAssets={modelAssets}
            hasAnyReference={hasAnyReference}
            screenRefs={screenRefs}
            updateScreenRef={updateScreenRef}
            customRefs={customRefs}
            setCustomRefs={setCustomRefs}
            customRefInputRef={customRefInputRef}
            uploadingRefForScreen={uploadingRefForScreen}
            handleCustomRefUpload={handleCustomRefUpload}
          />
        ) : (
          <div className="panel p-8 text-center">
            <ImageIcon className="w-10 h-10 text-neutral-300 mx-auto" />
            <p className="text-sm text-neutral-400 mt-2">请先完成文案规划</p>
            <p className="text-xs text-neutral-300 mt-1">文案规划完成后，首屏文案将自动填充到此处</p>
          </div>
        )
      )}

      {/* ====== 详情页 Tab ====== */}
      {activeTab === 'detail' && (
        <div className="space-y-4">
          {!project.firstScreenApproved ? (
            <div className="panel p-8 text-center">
              <Lock className="w-10 h-10 text-brass mx-auto mb-3" />
              <p className="text-sm text-brass font-medium">请先确认首屏图</p>
              <p className="text-xs text-neutral-400 mt-1">确认首屏后，详情页将沿用首屏确认时的风格，确保视觉一致</p>
            </div>
          ) : detailScreens.length === 0 ? (
            <div className="panel p-8 text-center">
              <ImageIcon className="w-10 h-10 text-neutral-300 mx-auto" />
              <p className="text-sm text-neutral-400 mt-2">请先完成文案规划</p>
            </div>
          ) : (
            detailScreens.map((screen) => (
              <div key={screen.index} className="panel p-4">
                <div className="flex items-center justify-between mb-3">
                  <div className="flex items-center gap-2">
                    <span className="w-6 h-6 rounded-full bg-moss/10 text-moss text-xs font-bold flex items-center justify-center">{screen.index}</span>
                    <h4 className="text-sm font-bold text-ink">第 {screen.index} 屏{screen.headline && <span className="font-normal text-neutral-500 ml-2">— {screen.headline}</span>}</h4>
                  </div>
                  <StatusBadge status={screen.status} />
                </div>
                <div className="flex gap-4">
                  <div className="flex gap-3 shrink-0">
                    <ImagePreviewBox label="文案版" imageUrl={screen.cleanImagePath || null} aspectRatio={project.aspectRatio} compact saveName={`${project.productName}_详情页第${screen.index}屏_文案版.png`} onClick={() => setLightboxImage(screen.cleanImagePath || null)} />
                    <ImagePreviewBox label="无文案版" imageUrl={screen.cleanImagePathNoText || null} aspectRatio={project.aspectRatio} compact saveName={`${project.productName}_详情页第${screen.index}屏_无文案版.png`} onClick={() => setLightboxImage(screen.cleanImagePathNoText || null)} />
                  </div>
                  <div className="flex-1 min-w-0 space-y-3">
                    <div className="space-y-1.5">
                      {screen.headline && <p className="text-sm font-bold text-ink">{screen.headline}</p>}
                      {screen.subheadline && <p className="text-xs text-neutral-600">{screen.subheadline}</p>}
                    </div>
                    <DetailPromptEditor screen={screen} projectId={project.id} onRefresh={onRefresh} />

                    {/* 参考图选择 — 在尺寸上方 */}
                    <ReferenceSelector
                      screenIndex={screen.index}
                      packagingAssets={packagingAssets}
                      competitorAssets={competitorAssets}
                      modelAssets={modelAssets}
                      hasAnyReference={hasAnyReference}
                      screenRefs={screenRefs}
                      updateScreenRef={updateScreenRef}
                      customRefs={customRefs}
                      setCustomRefs={setCustomRefs}
                      customRefInputRef={customRefInputRef}
                      uploadingRefForScreen={uploadingRefForScreen}
                      handleCustomRefUpload={handleCustomRefUpload}
                    />

                    <SizeSelector selectedSize={selectedSize} onChange={setSelectedSize} />

                    <div className="flex gap-2 flex-wrap">
                      <button className="btn btn-primary btn-sm" disabled={generating} onClick={() => handleGenerateWithRefs(screen.index, undefined, { width: selectedSize.width, height: selectedSize.height })}>
                        <WandSparkles className="w-3.5 h-3.5" /> {generating ? '生成中...' : screen.cleanImagePath ? '重新生成' : '生成'}
                      </button>
                      {screen.cleanImagePath && (
                        <button className="btn btn-secondary btn-sm" disabled={generating} onClick={() => { setSelectedDetailScreen(screen.index); setShowInstruction(true); }}>
                          <RotateCcw className="w-3.5 h-3.5" /> 修改重出
                        </button>
                      )}
                      {screen.status === 'IMAGE_READY' && (
                        <button className="btn btn-secondary btn-sm" onClick={() => onApproveScreen(screen.index)}><Check className="w-3.5 h-3.5" /> 通过</button>
                      )}
                    </div>
                    {showInstruction && selectedDetailScreen === screen.index && (
                      <div className="space-y-2">
                        <textarea className="field min-h-[50px] text-xs" placeholder="描述修改方向..." value={instruction} onChange={(e) => setInstruction(e.target.value)} />
                        <button className="btn btn-primary btn-sm" disabled={generating || !instruction.trim()} onClick={() => handleGenerateWithRefs(screen.index, instruction, { width: selectedSize.width, height: selectedSize.height })}>
                          <WandSparkles className="w-3.5 h-3.5" /> 按修改意见重新生成
                        </button>
                      </div>
                    )}
                  </div>
                </div>
              </div>
            ))
          )}
        </div>
      )}

      {/* ====== 主图 Tab ====== */}
      {activeTab === 'main-image' && (
        mainImageScreen ? (
        <div className="flex gap-5">
          <div className="flex-1 min-w-0">
            <div className="panel p-4">
              <div className="flex items-center justify-between mb-3">
                <h4 className="text-sm font-bold text-ink">主图预览</h4>
                {mainImageScreen.status && mainImageScreen.status !== 'DRAFT' && <StatusBadge status={mainImageScreen.status} />}
              </div>
              <div className="grid grid-cols-2 gap-3 mb-4">
                <ImagePreviewBox label="文案版" imageUrl={mainImageScreen.cleanImagePath || null} aspectRatio="1:1" saveName={`${project.productName}_主图_文案版.png`} onClick={() => setLightboxImage(mainImageScreen.cleanImagePath || null)} />
                <ImagePreviewBox label="无文案版" imageUrl={mainImageScreen.cleanImagePathNoText || null} aspectRatio="1:1" saveName={`${project.productName}_主图_无文案版.png`} onClick={() => setLightboxImage(mainImageScreen.cleanImagePathNoText || null)} />
              </div>

              {/* 参考图选择 — 在尺寸上方 */}
              <ReferenceSelector
                screenIndex={mainImageScreen.index}
                packagingAssets={packagingAssets}
                competitorAssets={competitorAssets}
                modelAssets={modelAssets}
                hasAnyReference={hasAnyReference}
                screenRefs={screenRefs}
                updateScreenRef={updateScreenRef}
                customRefs={customRefs}
                setCustomRefs={setCustomRefs}
                customRefInputRef={customRefInputRef}
                uploadingRefForScreen={uploadingRefForScreen}
                handleCustomRefUpload={handleCustomRefUpload}
              />

              <SizeSelector selectedSize={selectedSize} onChange={setSelectedSize} />

              <div className="flex gap-2 flex-wrap mt-3">
                <button className="btn btn-primary btn-sm" disabled={generating || locked} onClick={() => handleGenerateWithRefs(mainImageScreen.index, undefined, { width: selectedSize.width, height: selectedSize.height })}>
                  <WandSparkles className="w-3.5 h-3.5" /> {generating ? '生成中...' : mainImageScreen.cleanImagePath ? '重新生成' : '生成图片'}
                </button>
                {mainImageScreen.cleanImagePath && (
                  <button className="btn btn-secondary btn-sm" disabled={generating || locked} onClick={() => setShowInstruction(!showInstruction)}>
                    <RotateCcw className="w-3.5 h-3.5" /> 修改重出
                  </button>
                )}
              </div>
              {showInstruction && (
                <div className="mt-3 space-y-2">
                  <textarea className="field min-h-[60px]" placeholder="描述修改方向..." value={instruction} onChange={(e) => setInstruction(e.target.value)} />
                  <button className="btn btn-primary btn-sm" disabled={generating || !instruction.trim()} onClick={() => handleGenerateWithRefs(mainImageScreen.index, instruction, { width: selectedSize.width, height: selectedSize.height })}>
                    <WandSparkles className="w-3.5 h-3.5" /> 按修改意见重新生成
                  </button>
                </div>
              )}
            </div>
          </div>
          <div className="w-[320px] shrink-0 space-y-4">
            <ScreenCopyPanel screen={mainImageScreen} copyPlan={copyPlan} activeTab="main-image" />
            <PromptEditorPanel screen={mainImageScreen} locked={locked} projectId={project.id} onRefresh={onRefresh} />
          </div>
        </div>
        ) : (
          <div className="panel p-8 text-center">
            <ImageIcon className="w-10 h-10 text-neutral-300 mx-auto" />
            <p className="text-sm text-neutral-400 mt-2">请先完成文案规划</p>
            <p className="text-xs text-neutral-300 mt-1">文案规划完成后，主图文案将自动填充到此处</p>
          </div>
        )
      )}
    </>
  );
}

/* ============================================================
   自动化设计模式
   ============================================================ */

/** 压缩图片：长边限制 maxWidth，质量 0.8，输出 JPEG */
function ReferenceSelector({
  screenIndex, packagingAssets, competitorAssets, modelAssets,
  hasAnyReference, screenRefs, updateScreenRef,
  customRefs, setCustomRefs,
  customRefInputRef, uploadingRefForScreen, handleCustomRefUpload,
}: {
  screenIndex: number;
  packagingAssets: Asset[]; competitorAssets: Asset[]; modelAssets: Asset[];
  hasAnyReference: boolean;
  screenRefs: Record<number, ScreenReferenceOptions>; updateScreenRef: (idx: number, updates: Partial<ScreenReferenceOptions>) => void;
  customRefs: Record<number, string | null>; setCustomRefs: (refs: Record<number, string | null>) => void;
  customRefInputRef: React.RefObject<HTMLInputElement | null>; uploadingRefForScreen: number | null; handleCustomRefUpload: (screenIndex: number, files: FileList | null) => void;
}) {
  const ref = screenRefs[screenIndex] || {};
  const customRefPath = customRefs[screenIndex] || null;
  const hasAnyChecked = ref.usePackaging || ref.useCompetitor || ref.useModel || customRefPath;

  return (
    <div className="space-y-3">
      {/* 标题行 */}
      <div className="flex items-center gap-2">
        <RefImageIcon className="w-3.5 h-3.5 text-moss" />
        <span className="text-xs text-[#737373] font-medium">参考图</span>
        {hasAnyChecked && (
          <span className="px-1.5 py-0.5 rounded bg-moss/10 text-moss text-[10px] font-medium">已选</span>
        )}
      </div>

      {/* 勾选行 — 包装图/竞品/模特 */}
      <div className="flex flex-wrap gap-3">
        {/* 包装图 */}
        {packagingAssets.length > 0 && (
          <label className="flex items-center gap-2 cursor-pointer group">
            <input
              type="checkbox"
              className="accent-[#51634d] w-3.5 h-3.5"
              checked={ref.usePackaging || false}
              onChange={(e) => updateScreenRef(screenIndex, { usePackaging: e.target.checked, packagingAssetId: e.target.checked ? packagingAssets[0]?.id : undefined })}
            />
            <div className="flex items-center gap-1.5">
              <Package className="w-3.5 h-3.5 text-neutral-500 group-hover:text-moss transition-colors" />
              <span className="text-xs text-neutral-600 group-hover:text-ink transition-colors">包装图</span>
            </div>
            {/* 勾选后显示缩略图 */}
            {ref.usePackaging && (
              <div className="flex gap-1">
                {packagingAssets.slice(0, 3).map(a => (
                  <div key={a.id} className={`w-8 h-8 border rounded overflow-hidden bg-neutral-50 ${ref.packagingAssetId === a.id ? 'border-moss ring-1 ring-moss/30' : 'border-line'}`}>
                    <img src={a.path} alt="" className="w-full h-full object-contain cursor-pointer" onClick={() => updateScreenRef(screenIndex, { packagingAssetId: a.id })} />
                  </div>
                ))}
              </div>
            )}
          </label>
        )}

        {/* 竞品参考 */}
        {competitorAssets.length > 0 && (
          <label className="flex items-center gap-2 cursor-pointer group">
            <input
              type="checkbox"
              className="accent-[#51634d] w-3.5 h-3.5"
              checked={ref.useCompetitor || false}
              onChange={(e) => updateScreenRef(screenIndex, { useCompetitor: e.target.checked, competitorAssetId: e.target.checked ? competitorAssets[0]?.id : undefined })}
            />
            <div className="flex items-center gap-1.5">
              <Users className="w-3.5 h-3.5 text-neutral-500 group-hover:text-moss transition-colors" />
              <span className="text-xs text-neutral-600 group-hover:text-ink transition-colors">竞品参考</span>
            </div>
            {ref.useCompetitor && (
              <div className="flex gap-1">
                {competitorAssets.slice(0, 3).map(a => (
                  <div key={a.id} className={`w-6 h-10 border rounded overflow-hidden bg-neutral-50 ${ref.competitorAssetId === a.id ? 'border-moss ring-1 ring-moss/30' : 'border-line'}`}>
                    <img src={a.path} alt="" className="w-full h-full object-contain cursor-pointer" onClick={() => updateScreenRef(screenIndex, { competitorAssetId: a.id })} />
                  </div>
                ))}
              </div>
            )}
          </label>
        )}

        {/* 模特参考 */}
        {modelAssets.length > 0 && (
          <label className="flex items-center gap-2 cursor-pointer group">
            <input
              type="checkbox"
              className="accent-[#51634d] w-3.5 h-3.5"
              checked={ref.useModel || false}
              onChange={(e) => updateScreenRef(screenIndex, { useModel: e.target.checked, modelAssetId: e.target.checked ? modelAssets[0]?.id : undefined })}
            />
            <div className="flex items-center gap-1.5">
              <UserCircle className="w-3.5 h-3.5 text-neutral-500 group-hover:text-moss transition-colors" />
              <span className="text-xs text-neutral-600 group-hover:text-ink transition-colors">模特参考</span>
            </div>
            {ref.useModel && (
              <div className="flex gap-1">
                {modelAssets.slice(0, 3).map(a => (
                  <div key={a.id} className={`w-6 h-10 border rounded overflow-hidden bg-neutral-50 ${ref.modelAssetId === a.id ? 'border-moss ring-1 ring-moss/30' : 'border-line'}`}>
                    <img src={a.path} alt="" className="w-full h-full object-contain cursor-pointer" onClick={() => updateScreenRef(screenIndex, { modelAssetId: a.id })} />
                  </div>
                ))}
              </div>
            )}
          </label>
        )}
      </div>

      {/* 自定义参考图 — 上传按钮 */}
      <div className="flex items-center gap-3">
        <button
          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md border border-line text-xs text-neutral-600 hover:border-moss hover:text-moss transition-colors"
          onClick={() => {
            (customRefInputRef as React.MutableRefObject<HTMLInputElement | null>).current?.setAttribute('data-screen-index', String(screenIndex));
            (customRefInputRef as React.MutableRefObject<HTMLInputElement | null>).current?.click();
          }}
        >
          {uploadingRefForScreen === screenIndex ? (
            <Loader2 className="w-3.5 h-3.5 animate-spin" />
          ) : (
            <UploadCloud className="w-3.5 h-3.5" />
          )}
          {customRefPath ? '更换参考图' : '+ 上传参考图'}
        </button>
        {customRefPath && (
          <>
            <div className="w-8 h-12 border border-moss rounded overflow-hidden bg-neutral-50">
              <img src={customRefPath} alt="" className="w-full h-full object-contain" />
            </div>
            <button className="text-[10px] text-berry hover:underline" onClick={() => setCustomRefs({ ...customRefs, [screenIndex]: null })}>
              移除
            </button>
          </>
        )}
        {!customRefPath && !hasAnyReference && (
          <span className="text-[10px] text-neutral-400">可在上传资料中添加包装图/竞品/模特参考</span>
        )}
      </div>
    </div>
  );
}

/* ============================================================
   通用子组件
   ============================================================ */

async function downloadImage(imageUrl: string, filename: string) {
  try {
    const response = await fetch(imageUrl);
    const blob = await response.blob();
    const blobUrl = window.URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = blobUrl;
    link.download = filename;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    window.URL.revokeObjectURL(blobUrl);
  } catch {
    window.open(imageUrl, '_blank');
  }
}

function ImagePreviewBox({ label, imageUrl, aspectRatio, compact, onClick, saveName }: {
  label: string; imageUrl: string | null; aspectRatio: string; compact?: boolean; onClick?: () => void; saveName?: string;
}) {
  const aspectClass = aspectRatio === '9:16' ? 'aspect-[9/16]' : aspectRatio === '1:1' ? 'aspect-square' : aspectRatio === '16:9' ? 'aspect-video' : 'aspect-[3/4]';
  const sizeClass = compact ? 'w-[120px]' : '';

  return (
    <div>
      <div className="flex items-center justify-between mb-1">
        <p className="label">{label}</p>
        {imageUrl && saveName && (
          <button className="inline-flex items-center gap-1 text-[10px] text-moss hover:text-moss/80 font-medium transition-colors" onClick={(e) => { e.stopPropagation(); downloadImage(imageUrl, saveName); }}>
            <Download className="w-3 h-3" /> 保存
          </button>
        )}
      </div>
      <div className={`${aspectClass} ${sizeClass} min-h-[120px] border border-line rounded-md bg-neutral-100 flex items-center justify-center overflow-hidden relative group cursor-pointer`} onClick={onClick}>
        {imageUrl ? (
          <>
            <img src={imageUrl} alt={label} className="w-full h-full object-contain" />
            <div className="absolute inset-0 bg-black/0 group-hover:bg-black/10 transition-colors flex items-center justify-center">
              <ZoomIn className="w-5 h-5 text-white opacity-0 group-hover:opacity-80 transition-opacity drop-shadow-md" />
            </div>
          </>
        ) : (
          <div className="text-center"><ImageIcon className="w-6 h-6 text-neutral-300 mx-auto" /><p className="text-[10px] text-neutral-400 mt-0.5">待生成</p></div>
        )}
      </div>
    </div>
  );
}

function StatusBadge({ status }: { status: string }) {
  const styles: Record<string, string> = { DRAFT: 'bg-neutral-100 text-neutral-500', IMAGE_GENERATING: 'bg-amber-100 text-amber-700', IMAGE_READY: 'bg-blue-100 text-blue-700', APPROVED: 'bg-moss/10 text-moss', REVISION_REQUIRED: 'bg-berry/10 text-berry' };
  const labels: Record<string, string> = { DRAFT: '待生成', IMAGE_GENERATING: '生成中', IMAGE_READY: '已生成', APPROVED: '已通过', REVISION_REQUIRED: '需修改' };
  return <span className={`text-[10px] px-1.5 py-0.5 rounded font-semibold ${styles[status] || 'bg-neutral-100 text-neutral-500'}`}>{labels[status] || status}</span>;
}

function ScreenCopyPanel({ screen, copyPlan, activeTab }: {
  screen: Screen | undefined;
  copyPlan: { firstScreenPlans?: { headline: string }[]; detailScreenPlans?: { planName?: string }[][]; mainImageRefs?: { title: string }[] } | null;
  activeTab: string;
}) {
  return (
    <div className="panel p-4">
      <h4 className="text-sm font-bold text-ink mb-3">当前屏文案</h4>
      {screen ? (
        <div className="space-y-2 text-sm">
          {screen.headline && <div><span className="label">标题</span><p className="text-neutral-700">{screen.headline}</p></div>}
          {screen.subheadline && <div><span className="label">副标题</span><p className="text-neutral-600">{screen.subheadline}</p></div>}
          {screen.bodyCopy && <div><span className="label">正文</span><p className="text-neutral-600">{screen.bodyCopy}</p></div>}
          {screen.visualStrategy && <div><span className="label">视觉策略</span><p className="text-xs text-neutral-500 italic">{screen.visualStrategy}</p></div>}
        </div>
      ) : (
        <p className="text-xs text-neutral-400">完成文案规划后将自动填入</p>
      )}
    </div>
  );
}

function PromptEditorPanel({ screen, locked, projectId, onRefresh }: {
  screen: Screen | undefined; locked: boolean; projectId: string; onRefresh: () => void;
}) {
  const [editingPrompt, setEditingPrompt] = useState(false);
  const [promptDraft, setPromptDraft] = useState('');

  return (
    <div className="panel p-4">
      <div className="flex items-center justify-between mb-3">
        <h4 className="text-sm font-bold text-ink">生图提示词</h4>
        <button className="text-xs text-moss hover:underline disabled:text-neutral-300 disabled:no-underline" disabled={locked || !screen?.cleanPrompt} onClick={() => { if (screen?.cleanPrompt) { setEditingPrompt(!editingPrompt); if (!editingPrompt) setPromptDraft(screen.cleanPrompt); } }}>
          {editingPrompt ? '完成编辑' : '手动编辑'}
        </button>
      </div>
      {editingPrompt ? (
        <div className="space-y-2">
          <textarea className="field min-h-[120px] text-xs leading-5" value={promptDraft} onChange={(e) => setPromptDraft(e.target.value)} />
          <button className="btn btn-secondary btn-sm w-full" onClick={async () => { await fetch(`/api/projects/${projectId}/screens`, { method: 'PATCH', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ screenIndex: screen?.index, cleanPrompt: promptDraft }) }); setEditingPrompt(false); onRefresh(); }}>
            保存提示词
          </button>
        </div>
      ) : (
        <div className="bg-neutral-50 rounded-md p-3 max-h-40 overflow-auto">
          <p className="text-xs text-neutral-600 leading-5 whitespace-pre-wrap">{screen?.cleanPrompt || '完成文案规划 + 选择模板后，将自动组装提示词'}</p>
        </div>
      )}
    </div>
  );
}

function DetailPromptEditor({ screen, projectId, onRefresh }: { screen: Screen; projectId: string; onRefresh: () => void }) {
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState('');

  return (
    <div className="space-y-1.5">
      <div className="flex items-center justify-between">
        <span className="text-xs text-neutral-500 font-medium">生图提示词</span>
        {screen.cleanPrompt && (
          <button className="text-[10px] text-moss hover:underline" onClick={() => { if (editing) { setEditing(false); } else { setDraft(screen.cleanPrompt || ''); setEditing(true); } }}>
            {editing ? '完成编辑' : '手动修改'}
          </button>
        )}
      </div>
      {editing ? (
        <div className="space-y-1.5">
          <textarea className="field min-h-[80px] text-[11px] leading-4" value={draft} onChange={(e) => setDraft(e.target.value)} />
          <div className="flex gap-2">
            <button className="btn btn-primary btn-sm flex-1" onClick={async () => { await fetch(`/api/projects/${projectId}/screens`, { method: 'PATCH', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ screenIndex: screen.index, cleanPrompt: draft }) }); setEditing(false); onRefresh(); }}>
              保存提示词
            </button>
            <button className="btn btn-secondary btn-sm" onClick={() => setEditing(false)}>取消</button>
          </div>
        </div>
      ) : (
        <div className="bg-neutral-50 rounded p-2 max-h-28 overflow-auto">
          <p className="text-[11px] text-neutral-500 leading-4 whitespace-pre-wrap">{screen.cleanPrompt || '完成文案规划后，将自动组装提示词'}</p>
        </div>
      )}
      {screen.cleanPrompt && !editing && (
        <button className="text-[10px] text-moss hover:underline flex items-center gap-1" onClick={async () => { const res = await fetch(`/api/projects/${projectId}/optimize-prompt`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ screenIndex: screen.index }) }); if (res.ok) onRefresh(); }}>
          <WandSparkles className="w-3 h-3" /> AI 优化提示词
        </button>
      )}
    </div>
  );
}
