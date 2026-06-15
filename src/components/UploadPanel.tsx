'use client';

import { useState, useRef, useEffect } from 'react';
import { UploadCloud, ImageIcon, Sparkles, Trash2, ArrowRight, Save, Loader2, Package, Users, UserCircle, Plus } from 'lucide-react';
import { toast } from 'sonner';
import type { Project, Asset, AssetType } from '@/lib/types';

interface UploadPanelProps {
  project: Project;
  assets: Asset[];
  onAssetsChange: () => void;
  onAnalyze: () => void;
  analyzing: boolean;
  onApplyTemplate: (templateId: string) => void;
  styleScening: boolean;
}

const ACCEPTED_TYPES = 'image/png,image/jpeg,image/jpg,image/webp,image/svg+xml';

export default function UploadPanel({
  project,
  assets,
  onAssetsChange,
  onAnalyze,
  analyzing,
}: UploadPanelProps) {
  const [assetType, setAssetType] = useState<AssetType>('PRODUCT_VIEW');
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState('');
  const [dragOver, setDragOver] = useState(false);
  const [saving, setSaving] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);
  // 可选上传区的独立 file input
  const optionalFileInputRef = useRef<HTMLInputElement>(null);
  const [optionalUploadType, setOptionalUploadType] = useState<AssetType>('PACKAGING');

  // 本地表单状态
  const [form, setForm] = useState({
    productName: project.productName,
    brandName: project.brandName,
    platform: project.platform,
    aspectRatio: project.aspectRatio,
    screenCount: project.screenCount,
    baseInfo: project.baseInfo,
    productSize: project.productSize || '',
    materialCraft: project.materialCraft || '',
    targetAudience: project.targetAudience || '',
    visualKeywords: project.visualKeywords || '',
    sellingPoints: project.sellingPoints,
  });

  useEffect(() => {
    setForm({
      productName: project.productName,
      brandName: project.brandName,
      platform: project.platform,
      aspectRatio: project.aspectRatio,
      screenCount: project.screenCount,
      baseInfo: project.baseInfo,
      productSize: project.productSize || '',
      materialCraft: project.materialCraft || '',
      targetAudience: project.targetAudience || '',
      visualKeywords: project.visualKeywords || '',
      sellingPoints: project.sellingPoints,
    });
  }, [project.productName, project.brandName, project.platform, project.aspectRatio, project.screenCount, project.baseInfo, project.productSize, project.materialCraft, project.targetAudience, project.visualKeywords, project.sellingPoints]);

  const hasIdentity = project.completedPhases.includes('IDENTITY_ANALYZED');
  const canSubmit = form.productName.trim().length > 0 && form.sellingPoints.trim().length > 0;

  // 按类型过滤资产
  const productAssets = assets.filter(a => a.type === 'PRODUCT_VIEW' || a.type === 'DETAIL' || a.type === 'OTHER');
  const packagingAssets = assets.filter(a => a.type === 'PACKAGING');
  const competitorAssets = assets.filter(a => a.type === 'COMPETITOR');
  const modelAssets = assets.filter(a => a.type === 'MODEL_REFERENCE');

  const handleSave = async () => {
    setSaving(true);
    try {
      const res = await fetch(`/api/projects/${project.id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(form),
      });
      if (!res.ok) throw new Error('保存失败');
      toast.success('产品信息已保存');
      onAssetsChange();
    } catch {
      toast.error('保存失败，请重试');
    } finally {
      setSaving(false);
    }
  };

  const handleSaveAndAnalyze = async () => {
    setSaving(true);
    try {
      const res = await fetch(`/api/projects/${project.id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(form),
      });
      if (!res.ok) throw new Error('保存失败');
      setSaving(false);
      onAnalyze();
    } catch {
      setSaving(false);
      toast.error('保存失败，请重试');
    }
  };

  const handleUpload = async (files: FileList | null, type?: AssetType) => {
    if (!files || files.length === 0) return;
    setUploading(true);
    setError('');
    try {
      const formData = new FormData();
      for (let i = 0; i < files.length; i++) {
        formData.append('files', files[i]);
      }
      formData.append('assetType', type || assetType);
      const res = await fetch(`/api/projects/${project.id}/upload`, {
        method: 'POST',
        body: formData,
      });
      if (!res.ok) {
        const errData = await res.json().catch(() => ({}));
        throw new Error(errData.error || '上传失败');
      }
      toast.success(`成功上传 ${files.length} 张图片`);
      await onAssetsChange();
      if (fileInputRef.current) fileInputRef.current.value = '';
      if (optionalFileInputRef.current) optionalFileInputRef.current.value = '';
    } catch (err) {
      const msg = err instanceof Error ? err.message : '上传失败，请重试';
      setError(msg);
      toast.error(msg);
    } finally {
      setUploading(false);
    }
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files;
    if (files && files.length > 0) {
      handleUpload(files);
    }
  };

  const handleOptionalFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files;
    if (files && files.length > 0) {
      handleUpload(files, optionalUploadType);
    }
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setDragOver(false);
    handleUpload(e.dataTransfer.files);
  };

  const handleDeleteAsset = async (assetId: string) => {
    try {
      const res = await fetch(`/api/projects/${project.id}/upload?assetId=${assetId}`, {
        method: 'DELETE',
      });
      if (res.ok) {
        toast.success('已删除');
        onAssetsChange();
      }
    } catch {
      toast.error('删除失败');
    }
  };

  const triggerFileInput = () => {
    fileInputRef.current?.click();
  };

  const triggerOptionalUpload = (type: AssetType) => {
    setOptionalUploadType(type);
    setTimeout(() => {
      optionalFileInputRef.current?.click();
    }, 50);
  };

  return (
    <div className="space-y-5">
      {/* 隐藏的文件输入 */}
      <input
        ref={fileInputRef}
        type="file"
        multiple
        accept={ACCEPTED_TYPES}
        className="hidden"
        onChange={handleFileChange}
      />
      <input
        ref={optionalFileInputRef}
        type="file"
        multiple
        accept={ACCEPTED_TYPES}
        className="hidden"
        onChange={handleOptionalFileChange}
      />

      {/* 标题区 */}
      <div>
        <h2 className="text-2xl font-bold text-ink">上传资料</h2>
        <p className="text-sm text-neutral-500 mt-1">填写产品信息并上传产品图片，AI 将自动分析产品特征并生成 FEAB 亮点</p>
      </div>

      {/* 第1块：基础信息 */}
      <div className="panel p-5">
        <h3 className="text-base font-bold text-ink mb-3">基础信息</h3>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div>
            <label className="label mb-1 block">产品名 *</label>
            <input className="field" placeholder="如：霍尼韦尔净水增压手持花洒" value={form.productName} onChange={(e) => setForm((f) => ({ ...f, productName: e.target.value }))} />
          </div>
          <div>
            <label className="label mb-1 block">品牌</label>
            <input className="field" placeholder="如：Honeywell 霍尼韦尔" value={form.brandName} onChange={(e) => setForm((f) => ({ ...f, brandName: e.target.value }))} />
          </div>
          <div>
            <label className="label mb-1 block">目标平台</label>
            <input className="field" placeholder="如：Tmall / JD / Shopify" value={form.platform} onChange={(e) => setForm((f) => ({ ...f, platform: e.target.value }))} />
          </div>
          <div className="flex gap-3">
            <div className="flex-1">
              <label className="label mb-1 block">画面比例</label>
              <select className="field" value={form.aspectRatio} onChange={(e) => setForm((f) => ({ ...f, aspectRatio: e.target.value }))}>
                <option value="9:16">9:16</option>
                <option value="1:1">1:1</option>
                <option value="16:9">16:9</option>
              </select>
            </div>
            <div className="w-24">
              <label className="label mb-1 block">详情页数</label>
              <input type="number" className="field text-center" min={3} max={20} value={form.screenCount} onChange={(e) => setForm((f) => ({ ...f, screenCount: Math.max(3, Math.min(20, parseInt(e.target.value) || 6)) }))} />
            </div>
          </div>
        </div>
      </div>

      {/* 第2块：产品深度信息 */}
      <div className="panel p-5">
        <h3 className="text-base font-bold text-ink mb-3">产品深度信息</h3>
        <p className="text-xs text-neutral-400 mb-3">前4项由你填写，AI 将结合产品图自动生成 FEAB 产品亮点</p>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div className="sm:col-span-2">
            <label className="label mb-1 block">主视觉关键词</label>
            <input className="field" placeholder="如：深海蓝科技感、水流能量、过滤净化、强劲增压、礼盒品质" value={form.visualKeywords} onChange={(e) => setForm((f) => ({ ...f, visualKeywords: e.target.value }))} />
            <p className="text-[10px] text-neutral-400 mt-1">定义产品视觉调性，用于指导生图风格</p>
          </div>
          <div>
            <label className="label mb-1 block">产品尺寸总结</label>
            <textarea className="field min-h-[60px]" placeholder={"如：手持式圆形花洒\n花洒头：圆形大面板，100-120mm\n整体长度：250-270mm\n接口：G1/2 四分通用接口"} value={form.productSize} onChange={(e) => setForm((f) => ({ ...f, productSize: e.target.value }))} />
          </div>
          <div>
            <label className="label mb-1 block">材质工艺</label>
            <textarea className="field min-h-[60px]" placeholder={"如：外壳：高质感电镀枪灰金属\n出水面板：精密多孔出水盘\n喷嘴：防堵型硅胶喷嘴\n手柄内部：复合滤芯结构\n包装：黑红高端礼盒"} value={form.materialCraft} onChange={(e) => setForm((f) => ({ ...f, materialCraft: e.target.value }))} />
          </div>
          <div>
            <label className="label mb-1 block">目标受众</label>
            <textarea className="field min-h-[60px]" placeholder={"如：都市家庭用户 — 关注水质健康\n女性护肤用户 — 洗后不干不毛躁\n敏感肌人群 — 怕余氯刺激\n老小区/低水压 — 需增压出水\n送礼人群 — 礼盒包装体面"} value={form.targetAudience} onChange={(e) => setForm((f) => ({ ...f, targetAudience: e.target.value }))} />
          </div>
          <div>
            <label className="label mb-1 block">产品基础信息</label>
            <textarea className="field min-h-[60px]" placeholder="产品类型、核心定位、产品外观等补充信息" value={form.baseInfo} onChange={(e) => setForm((f) => ({ ...f, baseInfo: e.target.value }))} />
          </div>
          <div className="sm:col-span-2">
            <label className="label mb-1 block">核心卖点 *</label>
            <textarea className="field min-h-[80px]" placeholder={"逐条输入核心功能亮点，如：\n1. 复合滤芯过滤，减少杂质水垢铁锈\n2. 空气增压技术，低水压也能饱满出水\n3. 多档出水模式，柔和/强力/按摩一键切换\n4. Honeywell品牌品质+水效认证+检测报告"} value={form.sellingPoints} onChange={(e) => setForm((f) => ({ ...f, sellingPoints: e.target.value }))} />
          </div>
        </div>
      </div>

      {/* 第3块：产品图片上传（必填区） */}
      <div className="panel p-5">
        <div className="flex items-center justify-between mb-3">
          <h3 className="text-base font-bold text-ink">产品图片</h3>
          <div className="flex items-center gap-2">
            <select className="field w-auto inline-block text-sm" value={assetType} onChange={(e) => setAssetType(e.target.value as AssetType)}>
              <option value="PRODUCT_VIEW">产品正面/三视图</option>
              <option value="DETAIL">细节图</option>
              <option value="OTHER">其他</option>
            </select>
            <button type="button" className="btn btn-secondary btn-sm cursor-pointer" onClick={triggerFileInput} disabled={uploading}>
              {uploading ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <UploadCloud className="w-3.5 h-3.5" />}
              {uploading ? '上传中...' : '选择文件'}
            </button>
          </div>
        </div>

        {productAssets.length === 0 ? (
          <div
            className={`border-2 border-dashed rounded-md p-10 text-center transition-colors cursor-pointer ${dragOver ? 'border-moss bg-moss/5' : 'border-line hover:border-moss/50'}`}
            onDragOver={(e) => { e.preventDefault(); setDragOver(true); }}
            onDragLeave={() => setDragOver(false)}
            onDrop={handleDrop}
            onClick={triggerFileInput}
          >
            {uploading ? (
              <><Loader2 className="w-12 h-12 text-moss mx-auto mb-3 animate-spin" /><p className="text-sm text-moss font-medium">正在上传...</p></>
            ) : (
              <><UploadCloud className="w-12 h-12 text-neutral-300 mx-auto mb-3" /><p className="text-sm text-neutral-500">拖拽图片到此处，或点击选择本地文件</p><p className="text-[11px] text-neutral-300 mt-2">支持 PNG / JPG / WebP / SVG，可一次选择多张</p></>
            )}
          </div>
        ) : (
          <div className="grid grid-cols-3 sm:grid-cols-4 lg:grid-cols-5 gap-3">
            {productAssets.map((asset) => (
              <AssetCard key={asset.id} asset={asset} onDelete={handleDeleteAsset} />
            ))}
            <AddMoreCard uploading={uploading} onDragOver={(e) => { e.preventDefault(); setDragOver(true); }} onDragLeave={() => setDragOver(false)} onDrop={handleDrop} onClick={triggerFileInput} />
          </div>
        )}
      </div>

      {/* 第4块：包装图 */}
      <div className="panel p-5">
        <div className="flex items-center gap-2 mb-1">
          <Package className="w-4 h-4 text-moss" />
          <h3 className="text-base font-bold text-ink">包装图</h3>
          <span className="text-[10px] px-1.5 py-0.5 rounded bg-neutral-100 text-neutral-400">可选</span>
        </div>
        <p className="text-xs text-neutral-400 mb-3">上传产品包装图，生图时可勾选参考，保持包装外观一致</p>
        {packagingAssets.length > 0 ? (
          <div className="space-y-2">
            <div className="grid grid-cols-3 sm:grid-cols-4 lg:grid-cols-5 gap-3">
              {packagingAssets.map((asset) => (
                <AssetCard key={asset.id} asset={asset} onDelete={handleDeleteAsset} compact />
              ))}
              <button
                className="border-2 border-dashed border-line rounded-md p-2 flex flex-col items-center justify-center min-h-[80px] cursor-pointer hover:border-moss/50 transition-colors"
                onClick={() => triggerOptionalUpload('PACKAGING')}
              >
                <UploadCloud className="w-5 h-5 text-neutral-300" />
                <p className="text-[10px] text-neutral-400 mt-1">继续上传</p>
              </button>
            </div>
          </div>
        ) : (
          <button
            className="w-full border-2 border-dashed border-line rounded-md py-8 text-center hover:border-moss/50 transition-colors cursor-pointer"
            onClick={() => triggerOptionalUpload('PACKAGING')}
          >
            <UploadCloud className="w-8 h-8 text-neutral-300 mx-auto mb-1" />
            <p className="text-sm text-neutral-500">点击上传包装图</p>
            <p className="text-[10px] text-neutral-300 mt-1">支持 PNG / JPG / WebP</p>
          </button>
        )}
      </div>

      {/* 第5块：竞品参考 */}
      <div className="panel p-5">
        <div className="flex items-center gap-2 mb-1">
          <Users className="w-4 h-4 text-moss" />
          <h3 className="text-base font-bold text-ink">竞品参考</h3>
          <span className="text-[10px] px-1.5 py-0.5 rounded bg-neutral-100 text-neutral-400">可选</span>
        </div>
        <p className="text-xs text-neutral-400 mb-3">上传竞品详情页/海报，生图时可勾选参考风格和排版</p>
        {competitorAssets.length > 0 ? (
          <div className="space-y-2">
            <div className="grid grid-cols-3 sm:grid-cols-4 lg:grid-cols-5 gap-3">
              {competitorAssets.map((asset) => (
                <AssetCard key={asset.id} asset={asset} onDelete={handleDeleteAsset} compact />
              ))}
              <button
                className="border-2 border-dashed border-line rounded-md p-2 flex flex-col items-center justify-center min-h-[80px] cursor-pointer hover:border-moss/50 transition-colors"
                onClick={() => triggerOptionalUpload('COMPETITOR')}
              >
                <UploadCloud className="w-5 h-5 text-neutral-300" />
                <p className="text-[10px] text-neutral-400 mt-1">继续上传</p>
              </button>
            </div>
          </div>
        ) : (
          <button
            className="w-full border-2 border-dashed border-line rounded-md py-8 text-center hover:border-moss/50 transition-colors cursor-pointer"
            onClick={() => triggerOptionalUpload('COMPETITOR')}
          >
            <UploadCloud className="w-8 h-8 text-neutral-300 mx-auto mb-1" />
            <p className="text-sm text-neutral-500">点击上传竞品参考图</p>
            <p className="text-[10px] text-neutral-300 mt-1">支持 PNG / JPG / WebP</p>
          </button>
        )}
      </div>

      {/* 第6块：模特参考 */}
      <div className="panel p-5">
        <div className="flex items-center gap-2 mb-1">
          <UserCircle className="w-4 h-4 text-moss" />
          <h3 className="text-base font-bold text-ink">模特参考</h3>
          <span className="text-[10px] px-1.5 py-0.5 rounded bg-neutral-100 text-neutral-400">可选</span>
        </div>
        <p className="text-xs text-neutral-400 mb-3">上传模特参考图，生图时可勾选使用模特形象</p>
        {modelAssets.length > 0 ? (
          <div className="space-y-2">
            <div className="grid grid-cols-3 sm:grid-cols-4 lg:grid-cols-5 gap-3">
              {modelAssets.map((asset) => (
                <AssetCard key={asset.id} asset={asset} onDelete={handleDeleteAsset} compact />
              ))}
              <button
                className="border-2 border-dashed border-line rounded-md p-2 flex flex-col items-center justify-center min-h-[80px] cursor-pointer hover:border-moss/50 transition-colors"
                onClick={() => triggerOptionalUpload('MODEL_REFERENCE')}
              >
                <UploadCloud className="w-5 h-5 text-neutral-300" />
                <p className="text-[10px] text-neutral-400 mt-1">继续上传</p>
              </button>
            </div>
          </div>
        ) : (
          <button
            className="w-full border-2 border-dashed border-line rounded-md py-8 text-center hover:border-moss/50 transition-colors cursor-pointer"
            onClick={() => triggerOptionalUpload('MODEL_REFERENCE')}
          >
            <UploadCloud className="w-8 h-8 text-neutral-300 mx-auto mb-1" />
            <p className="text-sm text-neutral-500">点击上传模特参考图</p>
            <p className="text-[10px] text-neutral-300 mt-1">支持 PNG / JPG / WebP</p>
          </button>
        )}
      </div>

      {/* 底部操作栏 */}
      <div className="panel p-4">
        <div className="flex items-center justify-between gap-3">
          <div className="text-xs text-neutral-400">
            {!canSubmit ? '请填写产品名和核心卖点' : hasIdentity ? '产品已分析完成，可进入下一步' : '填写完成后点击分析，AI 将识别产品特征并生成 FEAB 亮点'}
          </div>
          <div className="flex items-center gap-3 shrink-0">
            <button className="btn btn-secondary btn-sm" disabled={!canSubmit || saving} onClick={handleSave}>
              <Save className="w-3.5 h-3.5" />
              {saving ? '保存中...' : '保存'}
            </button>
            {!hasIdentity && (
              <button className="btn btn-primary btn-sm" disabled={!canSubmit || saving || analyzing} onClick={handleSaveAndAnalyze}>
                <Sparkles className="w-3.5 h-3.5" />
                {analyzing ? '分析中...' : '保存并分析'}
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            )}
            {hasIdentity && (
              <button className="btn btn-primary btn-sm" onClick={() => onAnalyze()}>
                重新分析
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            )}
          </div>
        </div>
      </div>

      {/* 分析结果 — FEAB 亮点 */}
      {hasIdentity && project.productIdentityJson && (
        <div className="panel p-5">
          <h3 className="text-base font-bold text-ink mb-3">FEAB 产品亮点分析</h3>
          <div className="bg-neutral-950 rounded-md p-4 max-h-80 overflow-auto">
            <pre className="text-xs leading-5 text-neutral-100 font-mono">
              {(() => {
                try { return JSON.stringify(JSON.parse(project.productIdentityJson), null, 2); } catch { return project.productIdentityJson; }
              })()}
            </pre>
          </div>
        </div>
      )}
    </div>
  );
}

/* ============ 子组件 ============ */

function AssetCard({ asset, onDelete, compact }: { asset: Asset; onDelete: (id: string) => void; compact?: boolean }) {
  return (
    <div className={`border border-line rounded-md p-1.5 relative group ${compact ? '' : ''}`}>
      <div className={`bg-neutral-100 rounded overflow-hidden mb-1 ${compact ? 'aspect-square' : 'aspect-square'}`}>
        {asset.path ? (
          <img src={asset.path} alt={asset.filename} className="w-full h-full object-contain" />
        ) : (
          <div className="w-full h-full flex items-center justify-center"><ImageIcon className="w-6 h-6 text-neutral-400" /></div>
        )}
      </div>
      {!compact && <p className="text-[10px] text-neutral-700 truncate">{asset.filename}</p>}
      <button
        className="absolute top-0.5 right-0.5 w-5 h-5 rounded-full bg-ink/60 text-white flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity hover:bg-berry"
        onClick={() => onDelete(asset.id)}
        title="删除"
      >
        <Trash2 className="w-2.5 h-2.5" />
      </button>
    </div>
  );
}

function AddMoreCard({ uploading, onDragOver, onDragLeave, onDrop, onClick }: {
  uploading: boolean;
  onDragOver: (e: React.DragEvent) => void;
  onDragLeave: () => void;
  onDrop: (e: React.DragEvent) => void;
  onClick: () => void;
}) {
  return (
    <div
      className="border-2 border-dashed border-line rounded-md p-2 flex flex-col items-center justify-center min-h-[100px] cursor-pointer hover:border-moss/50 transition-colors"
      onDragOver={onDragOver}
      onDragLeave={onDragLeave}
      onDrop={onDrop}
      onClick={onClick}
    >
      {uploading ? (
        <Loader2 className="w-6 h-6 text-moss animate-spin" />
      ) : (
        <><UploadCloud className="w-6 h-6 text-neutral-300" /><p className="text-[10px] text-neutral-400 mt-1">继续上传</p></>
      )}
    </div>
  );
}
