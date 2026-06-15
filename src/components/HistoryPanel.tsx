'use client';

import { useState, useEffect, useCallback } from 'react';
import { Clock, ChevronRight, ChevronDown, Camera, Image, Download, RotateCcw, FolderOpen, Save, Package, Layers } from 'lucide-react';
import { toast } from 'sonner';
import type { Project, Asset, Screen, WorkflowSnapshot } from '@/lib/types';

interface HistoryPanelProps {
  projectId: string;
  onRestore?: () => void;
}

/* ---------- 工具函数 ---------- */

function formatTime(iso: string): string {
  const d = new Date(iso);
  const now = new Date();
  const diffMs = now.getTime() - d.getTime();
  const diffMin = Math.floor(diffMs / 60000);
  if (diffMin < 1) return '刚刚';
  if (diffMin < 60) return `${diffMin}分钟前`;
  const diffH = Math.floor(diffMin / 60);
  if (diffH < 24) return `${diffH}小时前`;
  return d.toLocaleDateString('zh-CN', { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' });
}

const STATUS_LABELS: Record<string, string> = {
  EMPTY: '初始',
  IDENTITY_ANALYZED: '已分析',
  STYLE_LOCKED: '已锁定风格',
  COPY_PLANNED: '已规划文案',
  COPY_CONFIRMED: '已确认文案',
  GENERATING: '生成中',
  COMPLETED: '已完成',
};

/* ---------- 下载图片 ---------- */

async function downloadImage(url: string, filename: string) {
  try {
    const res = await fetch(url);
    const blob = await res.blob();
    const blobUrl = window.URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = blobUrl;
    link.download = filename;
    link.click();
    window.URL.revokeObjectURL(blobUrl);
    toast.success('图片已保存');
  } catch {
    toast.error('保存失败');
  }
}

/* ---------- 图片预览弹窗 ---------- */

function ImageLightbox({ src, alt, onClose, onSave }: { src: string; alt: string; onClose: () => void; onSave: () => void }) {
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center" onClick={onClose}>
      <div className="absolute inset-0 bg-black/70" />
      <div className="relative max-w-[90vw] max-h-[90vh]" onClick={(e) => e.stopPropagation()}>
        <img src={src} alt={alt} className="max-w-full max-h-[85vh] object-contain rounded-lg shadow-2xl" />
        <div className="absolute top-3 right-3 flex gap-2">
          <button
            onClick={onSave}
            className="w-9 h-9 bg-white/90 rounded-full flex items-center justify-center hover:bg-white transition-colors"
            title="保存图片"
          >
            <Save className="w-4 h-4 text-gray-700" />
          </button>
          <button
            onClick={onClose}
            className="w-9 h-9 bg-white/90 rounded-full flex items-center justify-center hover:bg-white transition-colors"
            title="关闭"
          >
            ✕
          </button>
        </div>
      </div>
    </div>
  );
}

/* ---------- 项目数据类型 ---------- */

interface ProjectHistory {
  project: Project;
  snapshots: WorkflowSnapshot[];
  assets: Asset[];
  screens: Screen[];
  totalImages: number;
  latestTime: string;
}

/* ---------- 主面板 ---------- */

export default function HistoryPanel({ projectId, onRestore }: HistoryPanelProps) {
  const [projects, setProjects] = useState<ProjectHistory[]>([]);
  const [loading, setLoading] = useState(true);
  const [expandedProjectId, setExpandedProjectId] = useState<string | null>(null);
  const [lightboxSrc, setLightboxSrc] = useState<string | null>(null);
  const [lightboxAlt, setLightboxAlt] = useState('');
  const [restoring, setRestoring] = useState<string | null>(null);

  const fetchAllProjects = useCallback(async () => {
    try {
      // 获取所有项目
      const res = await fetch('/api/projects');
      if (res.ok) {
        const data = await res.json();
        const allProjects: Project[] = data.projects || [];

        // 对每个项目获取快照和图片
        const projectHistories: ProjectHistory[] = await Promise.all(
          allProjects.map(async (p) => {
            let snapshots: WorkflowSnapshot[] = [];
            let assets: Asset[] = [];
            let screens: Screen[] = [];

            try {
              const snapRes = await fetch(`/api/projects/${p.id}`);
              if (snapRes.ok) {
                const detail = await snapRes.json();
                assets = detail.assets || [];
                screens = detail.screens || [];
              }
            } catch { /* ignore */ }

            try {
              const snapRes = await fetch(`/api/projects/${p.id}/snapshots`);
              if (snapRes.ok) {
                const snapData = await snapRes.json();
                snapshots = snapData.snapshots || [];
              }
            } catch { /* ignore */ }

            // 计算总图片数
            const totalImages = screens.filter(s =>
              s.cleanImagePath && !s.cleanImagePath.includes('placeholder')
            ).length + screens.filter(s =>
              s.finalImagePath && !s.finalImagePath.includes('placeholder') && s.finalImagePath !== s.cleanImagePath
            ).length;

            const latestTime = snapshots.length > 0
              ? snapshots.sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime())[0].createdAt
              : p.updatedAt;

            return { project: p, snapshots, assets, screens, totalImages, latestTime };
          })
        );

        // 按最新时间排序
        projectHistories.sort((a, b) =>
          new Date(b.latestTime).getTime() - new Date(a.latestTime).getTime()
        );

        setProjects(projectHistories);
      }
    } catch {
      // ignore
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchAllProjects();
  }, [fetchAllProjects]);

  /* --- 恢复项目到当前工作台 --- */
  const handleRestore = async (sourceProjectId: string, sourceName: string) => {
    if (sourceProjectId === projectId) {
      toast.info('当前项目已在工作台');
      return;
    }
    setRestoring(sourceProjectId);
    try {
      const res = await fetch(`/api/projects/${projectId}/restore`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ sourceProjectId }),
      });
      if (res.ok) {
        toast.success(`已将「${sourceName}」恢复到工作台`);
        onRestore?.();
      } else {
        const err = await res.json();
        toast.error(err.error || '恢复失败');
      }
    } catch {
      toast.error('恢复请求失败');
    } finally {
      setRestoring(null);
    }
  };

  /* --- 提取项目中的所有图片 --- */
  const getProjectImages = (ph: ProjectHistory): { src: string; label: string; screenIndex: number; screenType: string }[] => {
    const images: { src: string; label: string; screenIndex: number; screenType: string }[] = [];
    for (const s of ph.screens) {
      const screenTypeLabel = s.screenType === 'FIRST_SCREEN' ? '首屏' : s.screenType === 'MAIN_IMAGE' ? '主图' : '详情页';
      if (s.cleanImagePath && !s.cleanImagePath.includes('placeholder')) {
        images.push({ src: s.cleanImagePath, label: `第${s.index}屏 ${screenTypeLabel} - 文案版`, screenIndex: s.index, screenType: s.screenType || 'DETAIL_SCREEN' });
      }
      if (s.finalImagePath && !s.finalImagePath.includes('placeholder') && s.finalImagePath !== s.cleanImagePath) {
        images.push({ src: s.finalImagePath, label: `第${s.index}屏 ${screenTypeLabel} - 无文案版`, screenIndex: s.index, screenType: s.screenType || 'DETAIL_SCREEN' });
      }
    }
    // 去重
    return images.filter((img, i, arr) => arr.findIndex(x => x.src === img.src) === i);
  };

  /* --- 提取快照中的图片 --- */
  const getSnapshotImages = (snap: WorkflowSnapshot): { src: string; label: string }[] => {
    const screens = (snap.screensData || []) as Screen[];
    const images: { src: string; label: string }[] = [];
    for (const s of screens) {
      if (s.cleanImagePath && !s.cleanImagePath.includes('placeholder')) {
        images.push({ src: s.cleanImagePath, label: `第${s.index}屏 - 文案版` });
      }
      if (s.finalImagePath && !s.finalImagePath.includes('placeholder') && s.finalImagePath !== s.cleanImagePath) {
        images.push({ src: s.finalImagePath, label: `第${s.index}屏 - 无文案版` });
      }
    }
    return images;
  };

  /* --- Loading --- */
  if (loading) {
    return (
      <div className="flex items-center justify-center h-64 text-gray-400">
        <div className="animate-spin w-6 h-6 border-2 border-gray-300 border-t-transparent rounded-full mr-2" />
        加载历史记录...
      </div>
    );
  }

  if (projects.length === 0) {
    return (
      <div className="text-center py-16 text-gray-400">
        <Clock className="w-12 h-12 mx-auto mb-3 opacity-50" />
        <p className="text-sm">暂无历史记录</p>
        <p className="text-xs mt-1 text-gray-300">完成文案规划或生图后会自动记录</p>
        <p className="text-xs mt-2 text-gray-300">注意：当前数据存储在内存中，服务重启后历史会清空</p>
      </div>
    );
  }

  return (
    <div className="space-y-3">
      {/* 标题 */}
      <div className="flex items-center justify-between">
        <h2 className="text-lg font-semibold" style={{ color: '#171717' }}>历史记录</h2>
        <span className="text-xs text-gray-400">{projects.length} 个项目</span>
      </div>

      {/* 项目列表 */}
      {projects.map((ph) => {
        const isExpanded = expandedProjectId === ph.project.id;
        const images = getProjectImages(ph);
        const isCurrentProject = ph.project.id === projectId;

        return (
          <div
            key={ph.project.id}
            className={`rounded-xl border bg-white overflow-hidden transition-all ${
              isCurrentProject ? 'border-[#51634d]/30 ring-1 ring-[#51634d]/10' : 'border-gray-200'
            }`}
          >
            {/* 项目头部 - 折叠行 */}
            <div
              className="px-4 py-3 flex items-center justify-between cursor-pointer hover:bg-gray-50 transition-colors"
              onClick={() => setExpandedProjectId(isExpanded ? null : ph.project.id)}
            >
              <div className="flex items-center gap-3">
                <div className={`w-9 h-9 rounded-lg flex items-center justify-center ${
                  isCurrentProject ? 'bg-[#51634d]/10 text-[#51634d]' : 'bg-gray-100 text-gray-500'
                }`}>
                  <Package className="w-4.5 h-4.5" />
                </div>
                <div>
                  <div className="flex items-center gap-2">
                    <span className="text-sm font-medium" style={{ color: '#171717' }}>
                      {ph.project.productName || ph.project.name || '未命名项目'}
                    </span>
                    {isCurrentProject && (
                      <span className="px-1.5 py-0.5 text-[10px] bg-[#51634d]/10 text-[#51634d] rounded font-medium">当前</span>
                    )}
                    {ph.project.brandName && (
                      <span className="text-xs text-gray-400">{ph.project.brandName}</span>
                    )}
                  </div>
                  <div className="text-xs text-gray-400 mt-0.5">
                    {formatTime(ph.latestTime)}
                    {ph.project.status && ` · ${STATUS_LABELS[ph.project.status] || ph.project.status}`}
                  </div>
                </div>
              </div>
              <div className="flex items-center gap-3">
                {images.length > 0 && (
                  <span className="flex items-center gap-1 px-2 py-0.5 text-[10px] bg-blue-50 text-blue-600 rounded-full">
                    <Camera className="w-3 h-3" />
                    {images.length} 张图
                  </span>
                )}
                {ph.project.sellingPoints && (
                  <span className="hidden sm:inline text-[10px] text-gray-400 truncate max-w-[120px]">
                    {ph.project.sellingPoints}
                  </span>
                )}
                {isExpanded ? <ChevronDown className="w-4 h-4 text-gray-400" /> : <ChevronRight className="w-4 h-4 text-gray-400" />}
              </div>
            </div>

            {/* 展开内容 */}
            {isExpanded && (
              <div className="border-t border-gray-100">
                {/* 项目信息概览 */}
                <div className="px-4 py-3 bg-gray-50/50 border-b border-gray-100">
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
                    <div>
                      <span className="text-gray-400">平台</span>
                      <p className="text-gray-700 font-medium mt-0.5">{ph.project.platform || '-'}</p>
                    </div>
                    <div>
                      <span className="text-gray-400">详情页数</span>
                      <p className="text-gray-700 font-medium mt-0.5">{ph.project.screenCount || '-'} 屏</p>
                    </div>
                    <div>
                      <span className="text-gray-400">上传资料</span>
                      <p className="text-gray-700 font-medium mt-0.5">{ph.assets.length} 个文件</p>
                    </div>
                    <div>
                      <span className="text-gray-400">生成图片</span>
                      <p className="text-gray-700 font-medium mt-0.5">{images.length} 张</p>
                    </div>
                  </div>
                  {ph.project.sellingPoints && (
                    <div className="mt-2 text-xs text-gray-500">
                      <span className="text-gray-400">卖点：</span>{ph.project.sellingPoints}
                    </div>
                  )}
                </div>

                {/* 上传的产品图 */}
                {ph.assets.length > 0 && (
                  <div className="px-4 py-3 border-b border-gray-100">
                    <div className="flex items-center gap-2 mb-2">
                      <FolderOpen className="w-3.5 h-3.5 text-gray-400" />
                      <span className="text-xs font-medium text-gray-500">产品图片</span>
                    </div>
                    <div className="flex gap-2 flex-wrap">
                      {ph.assets.slice(0, 8).map((asset, i) => (
                        <div
                          key={i}
                          className="w-12 h-12 rounded-lg border border-gray-100 overflow-hidden cursor-pointer hover:border-[#51634d]/50 transition-colors"
                          onClick={() => { setLightboxSrc(asset.path); setLightboxAlt(asset.filename); }}
                        >
                          <img src={asset.path} alt={asset.filename} className="w-full h-full object-cover" />
                        </div>
                      ))}
                      {ph.assets.length > 8 && (
                        <div className="w-12 h-12 rounded-lg border border-gray-100 bg-gray-50 flex items-center justify-center text-xs text-gray-400">
                          +{ph.assets.length - 8}
                        </div>
                      )}
                    </div>
                  </div>
                )}

                {/* 生成的图片 */}
                {images.length > 0 && (
                  <div className="px-4 py-3 border-b border-gray-100">
                    <div className="flex items-center gap-2 mb-2">
                      <Layers className="w-3.5 h-3.5 text-gray-400" />
                      <span className="text-xs font-medium text-gray-500">生成图片</span>
                    </div>
                    <div className="grid grid-cols-3 gap-2">
                      {images.map((img, idx) => (
                        <div
                          key={idx}
                          className="group relative aspect-[9/16] rounded-lg overflow-hidden border border-gray-100 hover:border-[#51634d]/50 cursor-pointer transition-colors"
                          onClick={() => { setLightboxSrc(img.src); setLightboxAlt(img.label); }}
                        >
                          <img src={img.src} alt={img.label} className="w-full h-full object-cover" />
                          {/* 悬浮操作 */}
                          <div className="absolute inset-0 bg-black/0 group-hover:bg-black/30 transition-colors flex items-end justify-center pb-2 opacity-0 group-hover:opacity-100">
                            <button
                              onClick={(e) => { e.stopPropagation(); downloadImage(img.src, `${ph.project.productName || 'image'}-${img.screenIndex}-${Date.now()}.png`); }}
                              className="flex items-center gap-1 px-2 py-1 bg-white/90 rounded text-xs font-medium text-gray-700 hover:bg-white"
                            >
                              <Download className="w-3 h-3" />
                              保存
                            </button>
                          </div>
                          {/* 屏幕类型标签 */}
                          <div className="absolute top-1.5 left-1.5 px-1.5 py-0.5 bg-black/50 rounded text-[10px] text-white">
                            {img.screenType === 'FIRST_SCREEN' ? '首屏' : img.screenType === 'MAIN_IMAGE' ? '主图' : `第${img.screenIndex}屏`}
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {/* 工作流记录（折叠的快照时间线） */}
                {ph.snapshots.length > 0 && (
                  <div className="px-4 py-3 border-b border-gray-100">
                    <div className="flex items-center gap-2 mb-2">
                      <Clock className="w-3.5 h-3.5 text-gray-400" />
                      <span className="text-xs font-medium text-gray-500">操作记录</span>
                    </div>
                    <div className="space-y-1.5">
                      {ph.snapshots
                        .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime())
                        .slice(0, 8)
                        .map((snap) => {
                          const snapImages = getSnapshotImages(snap);
                          return (
                            <div key={snap.id} className="flex items-center gap-2 text-xs">
                              <div className={`w-5 h-5 rounded-full flex items-center justify-center flex-shrink-0 ${
                                snap.type === 'GENERATE' ? 'bg-blue-50 text-blue-500' :
                                snap.type === 'COPY_PLAN' ? 'bg-amber-50 text-amber-600' :
                                snap.type === 'ANALYZE' ? 'bg-green-50 text-green-600' :
                                'bg-gray-50 text-gray-500'
                              }`}>
                                {snap.type === 'GENERATE' ? <Image className="w-2.5 h-2.5" /> :
                                 snap.type === 'COPY_PLAN' ? <span className="text-[8px]">文</span> :
                                 <span className="text-[8px]">析</span>}
                              </div>
                              <span className="text-gray-600 flex-1 truncate">{snap.label}</span>
                              {snapImages.length > 0 && (
                                <span className="text-gray-400">{snapImages.length} 图</span>
                              )}
                              <span className="text-gray-300 flex-shrink-0">{formatTime(snap.createdAt)}</span>
                            </div>
                          );
                        })}
                      {ph.snapshots.length > 8 && (
                        <div className="text-xs text-gray-400 pl-7">还有 {ph.snapshots.length - 8} 条记录...</div>
                      )}
                    </div>
                  </div>
                )}

                {/* 恢复按钮 */}
                {!isCurrentProject && (
                  <div className="px-4 py-3">
                    <button
                      onClick={() => handleRestore(ph.project.id, ph.project.productName || ph.project.name || '未命名')}
                      disabled={restoring === ph.project.id}
                      className="w-full flex items-center justify-center gap-2 px-4 py-2.5 bg-[#51634d] text-white rounded-lg text-sm font-medium hover:bg-[#51634d]/90 transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
                    >
                      <RotateCcw className={`w-4 h-4 ${restoring === ph.project.id ? 'animate-spin' : ''}`} />
                      {restoring === ph.project.id ? '恢复中...' : '恢复到工作台'}
                    </button>
                    <p className="text-[10px] text-gray-400 text-center mt-1.5">
                      将此项目的上传资料、文案规划、生图记录同步回工作台
                    </p>
                  </div>
                )}
              </div>
            )}
          </div>
        );
      })}

      {/* 图片预览弹窗 */}
      {lightboxSrc && (
        <ImageLightbox
          src={lightboxSrc}
          alt={lightboxAlt}
          onClose={() => setLightboxSrc(null)}
          onSave={() => downloadImage(lightboxSrc, `image-${Date.now()}.png`)}
        />
      )}
    </div>
  );
}
