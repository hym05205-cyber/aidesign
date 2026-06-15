'use client';

import { useState, useCallback, useEffect } from 'react';
import {
  X, UploadCloud, Loader2, Plus,
  Zap, Layers, WandSparkles, RotateCcw,
  ImageIcon, Download,
} from 'lucide-react';
import { toast } from 'sonner';
import type { Project, Screen, ImageSizeOption, Asset, AutoDesignSession, CompetitorScreenAnalysis, CompetitorOverallStyle } from '@/lib/types';
import { IMAGE_SIZE_PRESETS } from '@/lib/types';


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

/** 压缩图片：长边限制 maxWidth，质量 0.8，输出 JPEG */
async function compressImage(file: File, maxWidth = 2048): Promise<File> {
  if (file.size <= 4 * 1024 * 1024) return file; // 4MB 以下不压缩
  return new Promise((resolve) => {
    const img = new Image();
    img.onload = () => {
      const ratio = Math.min(1, maxWidth / Math.max(img.width, img.height));
      const w = Math.round(img.width * ratio);
      const h = Math.round(img.height * ratio);
      const canvas = document.createElement('canvas');
      canvas.width = w;
      canvas.height = h;
      const ctx = canvas.getContext('2d')!;
      ctx.drawImage(img, 0, 0, w, h);
      canvas.toBlob(
        (blob) => {
          if (!blob) { resolve(file); return; }
          resolve(new File([blob], file.name.replace(/\.\w+$/, '.jpg'), { type: 'image/jpeg' }));
        },
        'image/jpeg',
        0.8,
      );
    };
    img.onerror = () => resolve(file);
    img.src = URL.createObjectURL(file);
  });
}

export default function AutoDesignPanel({
  project, screens, assets, onRefresh, generating,
}: {
  project: Project; screens: Screen[]; assets: Asset[]; onRefresh: () => void; generating: boolean;
}) {
  const [detailCount, setDetailCount] = useState(5);
  const [selectedSize, setSelectedSize] = useState<ImageSizeOption>(IMAGE_SIZE_PRESETS[2]); // 默认 1K 9:16
  const [analyzing, setAnalyzing] = useState(false);
  const [generatingBatch, setGeneratingBatch] = useState(false);
  // 产品信息文件
  const [productInfoFilePath, setProductInfoFilePath] = useState<string | null>(null);
  const [uploadingProductInfo, setUploadingProductInfo] = useState(false);
  const [analyses, setAnalyses] = useState<CompetitorScreenAnalysis[] | null>(null);
  const [overallStyle, setOverallStyle] = useState<CompetitorOverallStyle | null>(null);
  const [editingPromptIdx, setEditingPromptIdx] = useState<number | null>(null);
  const [editPromptDraft, setEditPromptDraft] = useState('');
  // 产品信息（可选，不依赖上传资料）
  const [inputProductName, setInputProductName] = useState(project.productName || '');
  const [inputSellingPoints, setInputSellingPoints] = useState(project.sellingPoints || '');
  // AI 识别的产品信息
  const [recognizedProduct, setRecognizedProduct] = useState<{ productName: string; sellingPoints: string } | null>(null);
  // 上传状态
  const [uploading, setUploading] = useState(false);
  // 灯箱
  const [lightboxImg, setLightboxImg] = useState<string | null>(null);
  // 自动化设计专用资产（与上传资料板块完全隔离）
  const competitorAssets = assets.filter(a => a.type === 'AUTO_DESIGN_COMPETITOR');
  const productAssets = assets.filter(a => a.type === 'AUTO_DESIGN_PRODUCT');
  const modelAssets = assets.filter(a => a.type === 'AUTO_DESIGN_MODEL');
  const packagingAssets = assets.filter(a => a.type === 'AUTO_DESIGN_PACKAGING');

  // 加载持久化的 session
  const loadSession = useCallback(async () => {
    try {
      const res = await fetch(`/api/projects/${project.id}/auto-design/analyze`);
      if (res.ok) {
        const data = await res.json();
        if (data.session) {
          const s = data.session as AutoDesignSession;
          if (s.analyses && s.analyses.length > 0) {
            setAnalyses(s.analyses);
            setDetailCount(s.detailPageCount || 5);
            if (s.overallStyle) { setOverallStyle(s.overallStyle); }
            if (s.productName) { setInputProductName(s.productName); }
            if (s.sellingPoints) { setInputSellingPoints(s.sellingPoints); }
            if (s.productName || s.sellingPoints) {
              setRecognizedProduct({ productName: s.productName || '', sellingPoints: s.sellingPoints || '' });
            }
            if (s.productInfoFilePath) {
              setProductInfoFilePath(s.productInfoFilePath);
            }
            // model/packaging paths are restored via asset filtering (no separate state needed)
          }
        }
      }
    } catch { /* ignore */ }
  }, [project.id]);

  useEffect(() => { loadSession(); }, [loadSession]);

  // 上传竞品图（含压缩）
  const handleUploadCompetitor = async (files: FileList | null) => {
    if (!files || files.length === 0) return;
    const fileArray = Array.from(files);
    console.log(`[competitor upload] received ${fileArray.length} files`);
    setUploading(true);
    try {
      const compressed: File[] = [];
      for (let i = 0; i < fileArray.length; i++) {
        try { const c = await compressImage(fileArray[i]); compressed.push(c); }
        catch { compressed.push(fileArray[i]); }
      }
      const formData = new FormData();
      for (const f of compressed) formData.append('files', f);
      formData.append('assetType', 'AUTO_DESIGN_COMPETITOR');
      const res = await fetch(`/api/projects/${project.id}/upload`, { method: 'POST', credentials: 'include', body: formData });
      if (!res.ok) throw new Error('上传失败');
      onRefresh();
      toast.success(`上传 ${compressed.length} 张竞品图`);
    } catch {
      toast.error('竞品图上传失败');
    } finally {
      setUploading(false);
    }
  };

  // 上传产品图（含压缩）
  const handleUploadProduct = async (files: FileList | null) => {
    if (!files || files.length === 0) return;
    // 立即快照 — 防止 await 期间 React 重渲染导致 FileList 引用失效
    const fileArray = Array.from(files);
    console.log(`[product upload] received ${fileArray.length} files`);
    setUploading(true);
    try {
      const compressed: File[] = [];
      for (let i = 0; i < fileArray.length; i++) {
        try {
          const c = await compressImage(fileArray[i]);
          compressed.push(c);
        } catch { compressed.push(fileArray[i]); } // 压缩失败用原图
      }
      const formData = new FormData();
      for (const f of compressed) formData.append('files', f);
      formData.append('assetType', 'AUTO_DESIGN_PRODUCT');
      const res = await fetch(`/api/projects/${project.id}/upload`, { method: 'POST', credentials: 'include', body: formData });
      if (!res.ok) throw new Error('上传失败');
      onRefresh();
      toast.success(`上传 ${compressed.length} 张产品图`);
    } catch {
      toast.error('产品图上传失败');
    } finally {
      setUploading(false);
    }
  };

  // 上传模特图（含压缩）
  const handleUploadModel = async (files: FileList | null) => {
    if (!files || files.length === 0) return;
    const fileArray = Array.from(files);
    console.log(`[model upload] received ${fileArray.length} files`);
    setUploading(true);
    try {
      const compressed: File[] = [];
      for (let i = 0; i < fileArray.length; i++) {
        try { const c = await compressImage(fileArray[i]); compressed.push(c); }
        catch { compressed.push(fileArray[i]); }
      }
      const formData = new FormData();
      for (const f of compressed) formData.append('files', f);
      formData.append('assetType', 'AUTO_DESIGN_MODEL');
      const res = await fetch(`/api/projects/${project.id}/upload`, { method: 'POST', credentials: 'include', body: formData });
      if (!res.ok) throw new Error('上传失败');
      onRefresh();
      toast.success(`上传 ${compressed.length} 张模特图`);
    } catch {
      toast.error('模特图上传失败');
    } finally {
      setUploading(false);
    }
  };

  // 上传包装图（含压缩）
  const handleUploadPackaging = async (files: FileList | null) => {
    if (!files || files.length === 0) return;
    const fileArray = Array.from(files);
    console.log(`[packaging upload] received ${fileArray.length} files`);
    setUploading(true);
    try {
      const compressed: File[] = [];
      for (let i = 0; i < fileArray.length; i++) {
        try { const c = await compressImage(fileArray[i]); compressed.push(c); }
        catch { compressed.push(fileArray[i]); }
      }
      const formData = new FormData();
      for (const f of compressed) formData.append('files', f);
      formData.append('assetType', 'AUTO_DESIGN_PACKAGING');
      const res = await fetch(`/api/projects/${project.id}/upload`, { method: 'POST', credentials: 'include', body: formData });
      if (!res.ok) throw new Error('上传失败');
      onRefresh();
      toast.success(`上传 ${compressed.length} 张包装图`);
    } catch {
      toast.error('包装图上传失败');
    } finally {
      setUploading(false);
    }
  };

  // 删除图片
  const handleDeleteImage = async (imgPath: string, assetType: 'AUTO_DESIGN_COMPETITOR' | 'AUTO_DESIGN_PRODUCT' | 'AUTO_DESIGN_MODEL' | 'AUTO_DESIGN_PACKAGING') => {
    try {
      const assetList =
        assetType === 'AUTO_DESIGN_COMPETITOR' ? competitorAssets :
        assetType === 'AUTO_DESIGN_PRODUCT' ? productAssets :
        assetType === 'AUTO_DESIGN_MODEL' ? modelAssets : packagingAssets;
      const asset = assetList.find(a => a.path === imgPath);
      if (asset) {
        await fetch(`/api/projects/${project.id}/upload?assetId=${asset.id}`, { method: 'DELETE', credentials: 'include' });
      }
      onRefresh();
      toast.success('已删除');
    } catch {
      toast.error('删除失败');
    }
  };

  // 上传产品信息文件 (txt/md)
  const handleUploadProductInfoFile = async (files: FileList | null) => {
    if (!files || files.length === 0) return;
    setUploadingProductInfo(true);
    try {
      const formData = new FormData();
      formData.append('files', files[0]);
      formData.append('assetType', 'PRODUCT_INFO');
      const res = await fetch(`/api/projects/${project.id}/upload`, { method: 'POST', credentials: 'include', body: formData });
      if (!res.ok) throw new Error('上传失败');
      const data = await res.json();
      const uploadedPath = data.assets?.[0]?.path || null;
      setProductInfoFilePath(uploadedPath);
      toast.success(`已上传产品信息文件：${files[0].name}`);
    } catch {
      toast.error('产品信息文件上传失败');
    } finally {
      setUploadingProductInfo(false);
    }
  };

  // AI 拆解竞品 (v2 - fixed refresh)
  const handleAnalyzeCompetitor = async () => {
    console.log('[AutoDesign] analyze button clicked');
    if (competitorAssets.length === 0) { toast.error('请先上传竞品图'); return; }
    console.log('[AutoDesign] calling analyze API...');
    setAnalyzing(true);
    try {
      const res = await fetch(`/api/projects/${project.id}/auto-design/analyze`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({
          competitorImages: competitorAssets.map(a => a.path),
          productImages: productAssets.map(a => a.path),
          modelImages: modelAssets.length > 0 ? modelAssets.map(a => a.path) : undefined,
          packagingImages: packagingAssets.length > 0 ? packagingAssets.map(a => a.path) : undefined,
          detailPageCount: detailCount,
          productName: inputProductName || undefined,
          sellingPoints: inputSellingPoints || undefined,
          productInfoFilePath: productInfoFilePath || undefined,
        }),
      });
      if (!res.ok) {
        let errMsg = '拆解失败';
        try {
          const err = await res.json();
          errMsg = err.error || errMsg;
          console.error('[AutoDesign] analyze API error:', JSON.stringify(err));
        } catch {
          const text = await res.text().catch(() => '');
          console.error('[AutoDesign] analyze API returned non-JSON:', res.status, text.slice(0, 500));
          errMsg = `服务器错误 (${res.status})`;
        }
        throw new Error(errMsg);
      }
      const data = await res.json();
      setAnalyses(data.analyses || []);
      if (data.overallStyle) { setOverallStyle(data.overallStyle); }
      if (data.productInfo && (data.productInfo.productName || data.productInfo.sellingPoints)) {
        setRecognizedProduct(data.productInfo);
      }
      console.log('[AutoDesign] analyze success, analyses:', data.analyses?.length);
      toast.success('竞品拆解完成');
    } catch (err) {
      console.error('[AutoDesign] analyze failed:', err);
      toast.error(err instanceof Error ? err.message : '拆解失败');
    } finally {
      setAnalyzing(false);
    }
  };

  // 一键批量生成
  const handleBatchGenerate = async () => {
    if (!analyses || analyses.length === 0) { toast.error('请先拆解竞品'); return; }
    setGeneratingBatch(true);
    try {
      const res = await fetch(`/api/projects/${project.id}/auto-design/generate`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({
          analyses,
          overallStyle,
          customSize: { width: selectedSize.width, height: selectedSize.height },
          productImagePaths: productAssets.map(a => a.path),
        }),
      });
      if (!res.ok) {
        let errMsg = '生成失败';
        try {
          const err = await res.json();
          errMsg = err.error || errMsg;
          console.error('[AutoDesign] generate API error:', JSON.stringify(err));
        } catch {
          const text = await res.text().catch(() => '');
          console.error('[AutoDesign] generate API non-JSON:', res.status, text.slice(0, 500));
          errMsg = `服务器错误 (${res.status})`;
        }
        throw new Error(errMsg);
      }
      await onRefresh();
      toast.success('批量生成完成');
    } catch (err) {
      toast.error(err instanceof Error ? err.message : '生成失败');
    } finally {
      setGeneratingBatch(false);
    }
  };

  // 单屏重新生成
  const handleRegenerateSingle = async (screenIndex: number, prompt: string, customReferencePath?: string, instruction?: string) => {
    try {
      const res = await fetch(`/api/projects/${project.id}/auto-design/generate`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({
          screenIndex,
          prompt,
          overallStyle,
          customSize: { width: selectedSize.width, height: selectedSize.height },
          productImagePaths: productAssets.map(a => a.path),
          customReferencePath,
          instruction: instruction || undefined,
        }),
      });
      if (!res.ok) {
        let errMsg = '生成失败';
        try { const err = await res.json(); errMsg = err.error || errMsg; console.error('[AutoDesign] regen API error:', JSON.stringify(err)); }
        catch { console.error('[AutoDesign] regen API non-JSON:', res.status); errMsg = `服务器错误 (${res.status})`; }
        throw new Error(errMsg);
      }
      await onRefresh();
      setShowRegenInstructionFor(null);
      setRegenerateInstruction(prev => { const next = { ...prev }; delete next[screenIndex]; return next; });
      toast.success('重新生成完成');
    } catch (err) {
      toast.error(err instanceof Error ? err.message : '重新生成失败');
    }
  };

  // 自定义参考图上传（为单屏）
  const [customRefPath, setCustomRefPath] = useState<Record<number, string>>({});
  // 单屏修改意见
  const [regenerateInstruction, setRegenerateInstruction] = useState<Record<number, string>>({});
  const [showRegenInstructionFor, setShowRegenInstructionFor] = useState<number | null>(null);
  const handleCustomRefUploadAuto = async (files: FileList | null, screenIndex: number) => {
    if (!files || files.length === 0) return;
    try {
      const compressed = await compressImage(files[0]);
      const formData = new FormData();
      formData.append('files', compressed);
      formData.append('assetType', 'OTHER');
      const res = await fetch(`/api/projects/${project.id}/upload`, { method: 'POST', credentials: 'include', body: formData });
      if (!res.ok) throw new Error('上传失败');
      const data = await res.json();
      if (data.assets?.[0]?.path) {
        setCustomRefPath(prev => ({ ...prev, [screenIndex]: data.assets[0].path }));
      }
      toast.success('参考图已上传');
    } catch {
      toast.error('参考图上传失败');
    }
  };

  // 图片路径
  const competitorImagePaths = competitorAssets.map(a => a.path);
  const productImagePaths = productAssets.map(a => a.path);
  const modelImagePaths = modelAssets.map(a => a.path);
  const packagingImagePaths = packagingAssets.map(a => a.path);

  // 统计已生成屏数
  const generatedCount = analyses ? analyses.filter(a => {
    const screen = screens.find(s => s.index === a.screenIndex);
    return screen?.cleanImagePath;
  }).length : 0;

  return (
    <div className="space-y-5">
      {/* 灯箱 */}
      {lightboxImg && (
        <div className="fixed inset-0 z-50 bg-black/80 flex items-center justify-center" onClick={() => setLightboxImg(null)}>
          <img src={lightboxImg} alt="" className="max-h-[90vh] max-w-[90vw] object-contain" />
          <button className="absolute top-4 right-4 text-white/80 hover:text-white" onClick={() => setLightboxImg(null)}>
            <X className="w-8 h-8" />
          </button>
        </div>
      )}

      {/* Step 1: 上传竞品 + 产品图 + 产品信息 */}
      <div className="panel p-5">
        <div className="flex items-center gap-2 mb-3">
          <span className="w-6 h-6 rounded-full bg-moss text-white text-xs font-bold flex items-center justify-center">1</span>
          <h3 className="text-sm font-bold text-ink">上传竞品详情页 + 产品图片</h3>
        </div>
        <p className="text-xs text-neutral-400 mb-4">上传竞品完整详情页截图和你的产品图片，AI 将拆解竞品每一屏的排版和文案，仿照生成你的产品详情页</p>

        {/* 上传状态 */}
        {uploading && (
          <div className="flex items-center gap-2 p-3 bg-moss/5 rounded-md mb-3">
            <Loader2 className="w-4 h-4 animate-spin text-moss" />
            <span className="text-xs text-moss">正在压缩并上传图片...</span>
          </div>
        )}

        {/* 竞品图上传 */}
        <div className="mb-4">
          <h4 className="text-xs font-medium text-ink mb-2">竞品详情页截图</h4>
          {competitorImagePaths.length === 0 ? (
            <label className={`relative block border-2 border-dashed border-line rounded-md py-8 text-center cursor-pointer hover:border-moss/50 transition-colors ${uploading ? 'pointer-events-none opacity-50' : ''}`}>
              <input type="file" multiple accept="image/*" className="absolute inset-0 opacity-0 cursor-pointer" onChange={(e) => { handleUploadCompetitor(e.target.files); e.target.value = ''; }} />
              <UploadCloud className="w-8 h-8 text-neutral-300 mx-auto mb-1" />
              <p className="text-sm text-neutral-500">点击上传竞品详情页截图</p>
              <p className="text-[10px] text-neutral-400 mt-1">大图会自动压缩以保证 AI 识别效果</p>
            </label>
          ) : (
            <div className="flex gap-2 overflow-x-auto pb-1">
              {competitorImagePaths.map((img, i) => (
                <div key={i} className="shrink-0 w-16 h-28 border border-line rounded-md overflow-hidden bg-neutral-50 relative group">
                  <img src={img} alt={`竞品图${i + 1}`} className="w-full h-full object-contain cursor-pointer" onClick={() => setLightboxImg(img)} />
                  <button
                    className="absolute top-0.5 right-0.5 w-4 h-4 bg-black/60 text-white rounded-full flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity hover:bg-red-500"
                    onClick={() => handleDeleteImage(img, 'AUTO_DESIGN_COMPETITOR')}
                  >
                    <X className="w-2.5 h-2.5" />
                  </button>
                </div>
              ))}
              <label className={`relative shrink-0 w-16 h-28 border-2 border-dashed border-line rounded-md flex flex-col items-center justify-center hover:border-moss/50 transition-colors cursor-pointer ${uploading ? 'pointer-events-none opacity-50' : ''}`}>
                <input type="file" multiple accept="image/*" className="absolute inset-0 opacity-0 cursor-pointer" onChange={(e) => { handleUploadCompetitor(e.target.files); e.target.value = ''; }} />
                <Plus className="w-4 h-4 text-neutral-300" />
              </label>
            </div>
          )}
        </div>

        {/* 产品图上传 */}
        <div className="mb-4">
          <h4 className="text-xs font-medium text-ink mb-2">产品图片 <span className="text-neutral-400 font-normal">（选填）</span></h4>
          {productImagePaths.length === 0 ? (
            <label className={`relative block border-2 border-dashed border-line rounded-md py-6 text-center cursor-pointer hover:border-moss/50 transition-colors ${uploading ? 'pointer-events-none opacity-50' : ''}`}>
              <input type="file" multiple accept="image/*" className="absolute inset-0 opacity-0 cursor-pointer" onChange={(e) => { handleUploadProduct(e.target.files); e.target.value = ''; }} />
              <UploadCloud className="w-6 h-6 text-neutral-300 mx-auto mb-1" />
              <p className="text-xs text-neutral-500">上传产品图片，生成时会参考产品外观</p>
            </label>
          ) : (
            <div className="flex gap-2 overflow-x-auto pb-1">
              {productImagePaths.map((img, i) => (
                <div key={i} className="shrink-0 w-16 h-16 border border-line rounded-md overflow-hidden bg-neutral-50 relative group">
                  <img src={img} alt={`产品图${i + 1}`} className="w-full h-full object-contain cursor-pointer" onClick={() => setLightboxImg(img)} />
                  <button
                    className="absolute top-0.5 right-0.5 w-4 h-4 bg-black/60 text-white rounded-full flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity hover:bg-red-500"
                    onClick={() => handleDeleteImage(img, 'AUTO_DESIGN_PRODUCT')}
                  >
                    <X className="w-2.5 h-2.5" />
                  </button>
                </div>
              ))}
              <label className={`relative shrink-0 w-16 h-16 border-2 border-dashed border-line rounded-md flex flex-col items-center justify-center hover:border-moss/50 transition-colors cursor-pointer ${uploading ? 'pointer-events-none opacity-50' : ''}`}>
                <input type="file" multiple accept="image/*" className="absolute inset-0 opacity-0 cursor-pointer" onChange={(e) => { handleUploadProduct(e.target.files); e.target.value = ''; }} />
                <Plus className="w-4 h-4 text-neutral-300" />
              </label>
            </div>
          )}
        </div>

        {/* 模特图上传 */}
        <div className="mb-4">
          <h4 className="text-xs font-medium text-ink mb-2">模特图片 <span className="text-neutral-400 font-normal">（选填）</span></h4>
          {modelImagePaths.length === 0 ? (
            <label className={`relative block border-2 border-dashed border-line rounded-md py-5 text-center cursor-pointer hover:border-moss/50 transition-colors ${uploading ? 'pointer-events-none opacity-50' : ''}`}>
              <input type="file" multiple accept="image/*" className="absolute inset-0 opacity-0 cursor-pointer" onChange={(e) => { handleUploadModel(e.target.files); e.target.value = ''; }} />
              <UploadCloud className="w-5 h-5 text-neutral-300 mx-auto mb-0.5" />
              <p className="text-xs text-neutral-500">上传模特图，AI 将参照模特外形生成</p>
            </label>
          ) : (
            <div className="flex gap-2 overflow-x-auto pb-1">
              {modelImagePaths.map((img, i) => (
                <div key={i} className="shrink-0 w-16 h-20 border border-line rounded-md overflow-hidden bg-neutral-50 relative group">
                  <img src={img} alt={`模特图${i + 1}`} className="w-full h-full object-contain cursor-pointer" onClick={() => setLightboxImg(img)} />
                  <button
                    className="absolute top-0.5 right-0.5 w-4 h-4 bg-black/60 text-white rounded-full flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity hover:bg-red-500"
                    onClick={() => handleDeleteImage(img, 'AUTO_DESIGN_MODEL')}
                  >
                    <X className="w-2.5 h-2.5" />
                  </button>
                </div>
              ))}
              <label className={`relative shrink-0 w-16 h-20 border-2 border-dashed border-line rounded-md flex flex-col items-center justify-center hover:border-moss/50 transition-colors cursor-pointer ${uploading ? 'pointer-events-none opacity-50' : ''}`}>
                <input type="file" multiple accept="image/*" className="absolute inset-0 opacity-0 cursor-pointer" onChange={(e) => { handleUploadModel(e.target.files); e.target.value = ''; }} />
                <Plus className="w-4 h-4 text-neutral-300" />
              </label>
            </div>
          )}
        </div>

        {/* 包装图上传 */}
        <div className="mb-4">
          <h4 className="text-xs font-medium text-ink mb-2">产品包装图片 <span className="text-neutral-400 font-normal">（选填）</span></h4>
          {packagingImagePaths.length === 0 ? (
            <label className={`relative block border-2 border-dashed border-line rounded-md py-5 text-center cursor-pointer hover:border-moss/50 transition-colors ${uploading ? 'pointer-events-none opacity-50' : ''}`}>
              <input type="file" multiple accept="image/*" className="absolute inset-0 opacity-0 cursor-pointer" onChange={(e) => { handleUploadPackaging(e.target.files); e.target.value = ''; }} />
              <UploadCloud className="w-5 h-5 text-neutral-300 mx-auto mb-0.5" />
              <p className="text-xs text-neutral-500">上传包装盒/袋图片，AI 将参照包装外观生成</p>
            </label>
          ) : (
            <div className="flex gap-2 overflow-x-auto pb-1">
              {packagingImagePaths.map((img, i) => (
                <div key={i} className="shrink-0 w-16 h-16 border border-line rounded-md overflow-hidden bg-neutral-50 relative group">
                  <img src={img} alt={`包装图${i + 1}`} className="w-full h-full object-contain cursor-pointer" onClick={() => setLightboxImg(img)} />
                  <button
                    className="absolute top-0.5 right-0.5 w-4 h-4 bg-black/60 text-white rounded-full flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity hover:bg-red-500"
                    onClick={() => handleDeleteImage(img, 'AUTO_DESIGN_PACKAGING')}
                  >
                    <X className="w-2.5 h-2.5" />
                  </button>
                </div>
              ))}
              <label className={`relative shrink-0 w-16 h-16 border-2 border-dashed border-line rounded-md flex flex-col items-center justify-center hover:border-moss/50 transition-colors cursor-pointer ${uploading ? 'pointer-events-none opacity-50' : ''}`}>
                <input type="file" multiple accept="image/*" className="absolute inset-0 opacity-0 cursor-pointer" onChange={(e) => { handleUploadPackaging(e.target.files); e.target.value = ''; }} />
                <Plus className="w-4 h-4 text-neutral-300" />
              </label>
            </div>
          )}
        </div>

        {/* 产品信息（可选）+ 产品信息文件上传 */}
        <div className="space-y-3">
          <span className="text-[10px] text-neutral-400">产品信息（选填，可填写或上传文件，也可都不填让 AI 从竞品图识别）</span>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="label mb-1 block">产品名称</label>
              <input className="field text-sm" placeholder="如：霍尼韦尔花洒" value={inputProductName} onChange={(e) => setInputProductName(e.target.value)} />
            </div>
            <div>
              <label className="label mb-1 block">核心卖点（支持换行分段）</label>
              <textarea
                className="field text-sm min-h-[72px] resize-y"
                placeholder="每行一个卖点，如：&#10;增压节水，出水强劲&#10;三档模式切换&#10;304不锈钢材质"
                value={inputSellingPoints}
                onChange={(e) => setInputSellingPoints(e.target.value)}
                rows={3}
              />
            </div>
          </div>

          {/* 产品信息文件上传 */}
          <div>
            <label className="label mb-1 block">产品信息文件 <span className="text-neutral-400 font-normal">（选填，支持 .txt / .md / .docx / .xlsx / .pptx）</span></label>
            <div className="flex items-center gap-3">
              <label className={`relative inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md border border-line text-xs cursor-pointer transition-colors hover:border-moss hover:text-moss ${uploadingProductInfo ? 'pointer-events-none opacity-50' : ''}`}>
                <input
                  type="file"
                  accept=".txt,.md,.docx,.xlsx,.pptx"
                  className="absolute inset-0 opacity-0 cursor-pointer"
                  onChange={(e) => { handleUploadProductInfoFile(e.target.files); e.target.value = ''; }}
                />
                {uploadingProductInfo ? (
                  <><Loader2 className="w-3.5 h-3.5 animate-spin" /> 上传中...</>
                ) : productInfoFilePath ? (
                  <><UploadCloud className="w-3.5 h-3.5" /> 更换文件</>
                ) : (
                  <><UploadCloud className="w-3.5 h-3.5" /> 上传文件</>
                )}
              </label>
              {productInfoFilePath && (
                <div className="flex items-center gap-2 flex-1 min-w-0">
                  <span className="text-xs text-moss truncate bg-moss/5 px-2 py-1 rounded max-w-[260px]">
                    {productInfoFilePath.split('/').pop() || '已上传'}
                  </span>
                  <button
                    className="text-[10px] text-berry hover:underline shrink-0"
                    onClick={() => { setProductInfoFilePath(null); toast.success('已移除产品信息文件'); }}
                  >
                    移除
                  </button>
                </div>
              )}
              {!productInfoFilePath && (
                <span className="text-[10px] text-neutral-400">上传后 AI 将读取文件内容辅助分析</span>
              )}
            </div>
          </div>

          {recognizedProduct && !inputProductName && (
            <div className="text-xs text-moss bg-moss/5 rounded-md p-2">
              AI 识别：{recognizedProduct.productName} | 卖点：{recognizedProduct.sellingPoints}
            </div>
          )}
        </div>

        <div className="flex items-center gap-4 mt-4">
          <div>
            <label className="label mb-1 block">详情页屏数</label>
            <input type="number" className="field w-20 text-center" min={3} max={20} value={detailCount} onChange={(e) => setDetailCount(Math.max(3, Math.min(20, parseInt(e.target.value) || 5)))} />
          </div>
          <button type="button" className="btn btn-primary btn-sm" disabled={analyzing || competitorImagePaths.length === 0} onClick={(e) => { e.preventDefault(); handleAnalyzeCompetitor(); }}>
            {analyzing ? <><Loader2 className="w-3.5 h-3.5 animate-spin" /> 拆解中...</> : <><Zap className="w-3.5 h-3.5" /> AI 拆解竞品</>}
          </button>
        </div>
      </div>

      {/* Step 2: 拆解结果 */}
      {analyses && analyses.length > 0 && (
        <div className="panel p-5">
          <div className="flex items-start justify-between mb-4 gap-4">
            <div className="flex items-center gap-2 shrink-0">
              <span className="w-6 h-6 rounded-full bg-moss text-white text-xs font-bold flex items-center justify-center">2</span>
              <h3 className="text-sm font-bold text-ink">竞品拆解结果</h3>
              <span className="text-[10px] text-neutral-400">{generatedCount}/{analyses.length} 已生成</span>
            </div>
            <div className="flex items-start gap-4">
              <SizeSelector selectedSize={selectedSize} onChange={setSelectedSize} />
              <button type="button" className="btn btn-primary btn-sm shrink-0" disabled={generatingBatch} onClick={handleBatchGenerate}>
                {generatingBatch
                  ? <><Loader2 className="w-3.5 h-3.5 animate-spin" /> 生成中（并发 {analyses.length} 张）...</>
                  : <><Layers className="w-3.5 h-3.5" /> 一键生成 {analyses.length} 张图</>}
              </button>
            </div>
          </div>

          {/* 整体风格定调 */}
          {overallStyle && (
            <div className="mb-4 bg-[#f7f7f2] rounded-md p-3 border border-line">
              <h4 className="text-xs font-bold text-ink mb-2">整体风格定调（来自竞品）</h4>
              <div className="grid grid-cols-2 gap-x-4 gap-y-1 text-[11px]">
                <div><span className="text-neutral-400">色调：</span><span className="text-ink">{overallStyle.colorTone}</span></div>
                <div><span className="text-neutral-400">配色方案：</span><span className="text-ink">{overallStyle.colorPalette}</span></div>
                <div><span className="text-neutral-400">视觉风格：</span><span className="text-ink">{overallStyle.visualStyle}</span></div>
                <div><span className="text-neutral-400">排版特征：</span><span className="text-ink">{overallStyle.typographyStyle}</span></div>
                <div><span className="text-neutral-400">氛围：</span><span className="text-ink">{overallStyle.atmosphere}</span></div>
                <div><span className="text-neutral-400">光影特征：</span><span className="text-ink">{overallStyle.lighting}</span></div>
                <div><span className="text-neutral-400">质感方向：</span><span className="text-ink">{overallStyle.texture}</span></div>
                {overallStyle.compositionPrinciple && <div className="col-span-2"><span className="text-neutral-400">构图原则：</span><span className="text-ink">{overallStyle.compositionPrinciple}</span></div>}
              </div>
            </div>
          )}

          <div className="space-y-3">
            {analyses.map((a, i) => {
              const screen = screens.find(s => s.index === a.screenIndex);
              const hasImage = !!screen?.cleanImagePath;
              return (
                <div key={i} className="border border-line rounded-md p-4">
                  <div className="flex items-center justify-between mb-2">
                    <div className="flex items-center gap-2">
                      <h4 className="text-sm font-bold text-ink">第 {a.screenIndex} 屏</h4>
                      <span className="text-[10px] bg-neutral-100 text-neutral-500 px-1.5 py-0.5 rounded">{a.screenRole}</span>
                      {hasImage && <StatusBadge status={screen.status} />}
                    </div>
                    <div className="flex items-center gap-2">
                      <label className="relative text-[10px] text-moss hover:underline cursor-pointer flex items-center gap-0.5">
                        <input type="file" accept="image/*" className="absolute inset-0 opacity-0 cursor-pointer" onChange={(e) => { handleCustomRefUploadAuto(e.target.files, a.screenIndex); e.target.value = ''; }} />
                        <ImageIcon className="w-3 h-3" /> 参考图
                      </label>
                    </div>
                  </div>

                  {/* 自定义参考图缩略图 */}
                  {customRefPath[a.screenIndex] && (
                    <div className="mb-2 flex items-center gap-1">
                      <span className="text-[10px] text-neutral-400">自定义参考图：</span>
                      <div className="w-10 h-10 border border-line rounded overflow-hidden">
                        <img src={customRefPath[a.screenIndex]} alt="" className="w-full h-full object-contain" />
                      </div>
                      <button className="text-[10px] text-red-400 hover:text-red-500" onClick={() => setCustomRefPath(prev => { const next = { ...prev }; delete next[a.screenIndex]; return next; })}>
                        <X className="w-3 h-3" />
                      </button>
                    </div>
                  )}

                  {/* 预览图 - 可点击放大 */}
                  {hasImage && screen.cleanImagePath && (
                    <div className="flex gap-2 mb-3">
                      <div className="w-20 h-32 border border-line rounded-md overflow-hidden bg-neutral-50 cursor-pointer hover:ring-2 hover:ring-moss/30 transition" onClick={() => setLightboxImg(screen.cleanImagePath!)}>
                        <img src={screen.cleanImagePath} alt="" className="w-full h-full object-contain" />
                      </div>
                    </div>
                  )}

                  <div className="space-y-1.5 text-xs">
                    <p><span className="font-medium text-neutral-700">排版：</span>{a.layoutDescription}</p>
                    <p><span className="font-medium text-neutral-700">文案：</span>{a.copyText}</p>
                    <p><span className="font-medium text-neutral-700">视觉风格：</span>{a.visualStyle}</p>
                    <p><span className="font-medium text-neutral-700">配色：</span>{a.colorPalette}</p>
                  </div>

                  {/* 提示词 - 可编辑 */}
                  <div className="mt-2">
                    <div className="flex items-center justify-between">
                      <span className="text-[10px] text-neutral-400">生图提示词</span>
                      <button className="text-[10px] text-moss hover:underline" onClick={() => { if (editingPromptIdx === a.screenIndex) { setEditingPromptIdx(null); } else { setEditPromptDraft(a.imageGenerationPrompt); setEditingPromptIdx(a.screenIndex); } }}>
                        {editingPromptIdx === a.screenIndex ? '完成' : '修改'}
                      </button>
                    </div>
                    {editingPromptIdx === a.screenIndex ? (
                      <div className="space-y-1.5 mt-1">
                        <textarea className="field min-h-[60px] text-[11px] leading-4" value={editPromptDraft} onChange={(e) => setEditPromptDraft(e.target.value)} />
                        <button type="button" className="btn btn-primary btn-sm" onClick={() => {
                          const updated = [...analyses];
                          updated[i] = { ...updated[i], imageGenerationPrompt: editPromptDraft };
                          setAnalyses(updated);
                          setEditingPromptIdx(null);
                          handleRegenerateSingle(a.screenIndex, editPromptDraft, customRefPath[a.screenIndex]);
                        }}>
                          保存并重新生成
                        </button>
                      </div>
                    ) : (
                      <p className="text-[10px] text-neutral-500 mt-1 line-clamp-3">{a.imageGenerationPrompt}</p>
                    )}
                  </div>

                  {/* 单屏操作 */}
                  <div className="flex gap-2 mt-3 flex-wrap">
                    <button
                      className="btn btn-secondary btn-sm"
                      disabled={generatingBatch}
                      onClick={() => {
                        if (showRegenInstructionFor === a.screenIndex) {
                          setShowRegenInstructionFor(null);
                        } else {
                          setShowRegenInstructionFor(a.screenIndex);
                        }
                      }}
                    >
                      <RotateCcw className="w-3 h-3" /> {hasImage ? '重新生成' : '生成此屏'}
                    </button>
                    {hasImage && (
                      <button className="btn btn-secondary btn-sm" onClick={() => downloadImage(screen.cleanImagePath!, `${project.productName || 'product'}_第${a.screenIndex}屏.png`)}>
                        <Download className="w-3 h-3" /> 保存
                      </button>
                    )}
                  </div>

                  {/* 修改意见输入框 */}
                  {showRegenInstructionFor === a.screenIndex && (
                    <div className="mt-3 space-y-2 border-t border-line pt-3">
                      <label className="text-xs text-neutral-600 font-medium block">修改意见（描述你希望调整的方向）</label>
                      <textarea
                        className="field text-xs min-h-[60px]"
                        placeholder="例如：背景换成浅蓝色、产品放大、文字排版靠左、去掉装饰元素..."
                        value={regenerateInstruction[a.screenIndex] || ''}
                        onChange={(e) => setRegenerateInstruction(prev => ({ ...prev, [a.screenIndex]: e.target.value }))}
                      />
                      <div className="flex gap-2">
                        <button
                          className="btn btn-primary btn-sm"
                          disabled={generatingBatch || !(regenerateInstruction[a.screenIndex] || '').trim()}
                          onClick={() => {
                            const instr = regenerateInstruction[a.screenIndex] || '';
                            handleRegenerateSingle(a.screenIndex, a.imageGenerationPrompt, customRefPath[a.screenIndex], instr);
                          }}
                        >
                          <WandSparkles className="w-3 h-3" /> 按修改意见重新生成
                        </button>
                        <button
                          className="btn btn-secondary btn-sm"
                          onClick={() => {
                            handleRegenerateSingle(a.screenIndex, a.imageGenerationPrompt, customRefPath[a.screenIndex]);
                          }}
                        >
                          直接重新生成
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}

/* ============================================================
   参考图选择器 — 每张图独立的勾选+自定义参考图
   始终可见，放在图片尺寸上方
   ============================================================ */


function StatusBadge({ status }: { status: string }) {
  const styles: Record<string, string> = { DRAFT: 'bg-neutral-100 text-neutral-500', IMAGE_GENERATING: 'bg-amber-100 text-amber-700', IMAGE_READY: 'bg-blue-100 text-blue-700', APPROVED: 'bg-moss/10 text-moss', REVISION_REQUIRED: 'bg-berry/10 text-berry' };
  const labels: Record<string, string> = { DRAFT: '待生成', IMAGE_GENERATING: '生成中', IMAGE_READY: '已生成', APPROVED: '已通过', REVISION_REQUIRED: '需修改' };
  return <span className={`text-[10px] px-1.5 py-0.5 rounded font-semibold ${styles[status] || 'bg-neutral-100 text-neutral-500'}`}>{labels[status] || status}</span>;
}

