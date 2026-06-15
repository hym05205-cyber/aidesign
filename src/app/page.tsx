'use client';

import { useState, useEffect, useCallback } from 'react';
import { toast } from 'sonner';
import type { Project, Asset, Screen, NavPanel, ScreenReferenceOptions } from '@/lib/types';
import Sidebar from '@/components/Sidebar';
import WorkspacePanel from '@/components/WorkspacePanel';
import AutoDesignPanel from '@/components/AutoDesignPanel';
import ExportPanel from '@/components/ExportPanel';
import StyleTemplatePanel from '@/components/StyleTemplatePanel';
import PromptEditorPanel from '@/components/PromptEditorPanel';
import HistoryPanel from '@/components/HistoryPanel';
import StaffManagementPanel from '@/components/StaffManagementPanel';

export default function HomePage() {
  const [project, setProject] = useState<Project | null>(null);
  const [projectAssets, setProjectAssets] = useState<Asset[]>([]);
  const [projectScreens, setProjectScreens] = useState<Screen[]>([]);
  const [activePanel, setActivePanel] = useState<NavPanel>('workspace');
  const [loading, setLoading] = useState(true);
  const [analyzing, setAnalyzing] = useState(false);
  const [styleScening, setStyleScening] = useState(false);
  const [copyPlanning, setCopyPlanning] = useState(false);
  const [generating, setGenerating] = useState(false);
  const [userAccount, setUserAccount] = useState<string | undefined>();
  const [isAdmin, setIsAdmin] = useState(false);

  // 初始化：获取或创建默认项目
  useEffect(() => {
    initProject();
  }, []);

  const initProject = async () => {
    try {
      // 获取用户会话
      const sessionRes = await fetch('/api/auth/session');
      if (sessionRes.ok) {
        const sessionData = await sessionRes.json();
        if (sessionData.user) {
          setUserAccount(sessionData.user.account);
          setIsAdmin(sessionData.isAdmin === true);
        }
      }

      // 获取或自动创建默认项目
      const res = await fetch('/api/projects?default=1');
      if (res.ok) {
        const data = await res.json();
        setProject(data.project);
        setProjectAssets(data.assets || []);
        setProjectScreens(data.screens || []);
      } else {
        // 创建默认项目
        const createRes = await fetch('/api/projects', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ name: '我的项目' }),
        });
        const created = await createRes.json();
        setProject(created);
        setProjectAssets([]);
        setProjectScreens([]);
      }
    } catch {
      // fallback
    } finally {
      setLoading(false);
    }
  };

  const refreshProject = useCallback(async () => {
    if (!project) return;
    try {
      const res = await fetch(`/api/projects/${project.id}`);
      if (res.ok) {
        const data = await res.json();
        setProject(data.project);
        setProjectAssets(data.assets || []);
        setProjectScreens(data.screens || []);
      }
    } catch {
      // ignore
    }
  }, [project]);

  // Phase 1: 产品分析
  const handleAnalyze = async () => {
    if (!project) return;
    setAnalyzing(true);
    try {
      const res = await fetch(`/api/projects/${project.id}/analyze`, { method: 'POST' });
      if (!res.ok) {
        const err = await res.json();
        toast.error(err.error || '分析失败');
      }
      await refreshProject();
    } catch {
      toast.error('分析请求失败');
    } finally {
      setAnalyzing(false);
    }
  };

  // 选择风格模板：先保存 ID，如果 Phase 1 已完成则自动触发 Phase 2
  const handleStyleScene = async (templateId: string) => {
    if (!project) return;
    // 先保存模板 ID
    try {
      await fetch(`/api/projects/${project.id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ currentTemplateId: templateId }),
      });
      await refreshProject();
    } catch {
      toast.error('保存模板失败');
    }
    // 如果 Phase 1 已完成，自动触发 Phase 2 风格场景
    if (project.completedPhases.includes('IDENTITY_ANALYZED')) {
      setStyleScening(true);
      try {
        const res = await fetch(`/api/projects/${project.id}/style-scene`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ templateId }),
        });
        if (!res.ok) {
          const err = await res.json();
          toast.error(err.error || '风格设定失败');
        } else {
          toast.success('风格模板已应用');
        }
        await refreshProject();
      } catch {
        toast.error('风格请求失败');
      } finally {
        setStyleScening(false);
      }
    }
  };

  // Phase 3: 文案规划
  const handleCopyPlan = async () => {
    if (!project) return;
    setCopyPlanning(true);
    try {
      const res = await fetch(`/api/projects/${project.id}/copy-plan`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ templateId: project.currentTemplateId }),
      });
      if (!res.ok) {
        const err = await res.json();
        toast.error(err.error || '文案规划失败');
      }
      await refreshProject();
    } catch {
      toast.error('文案规划请求失败');
    } finally {
      setCopyPlanning(false);
    }
  };

  // 确认文案方案 → 保存选择到 screens → 跳转到生图
  const [confirming, setConfirming] = useState(false);
  const handleConfirmCopyPlan = async (selectedFirstScreen: number, selectedDetailPlan: number, selectedMainImage: number, selectedDetailStyleIndex: number) => {
    if (!project) return;
    setConfirming(true);
    try {
      // 将用户选择的文案方案写入 screens
      await fetch(`/api/projects/${project.id}/screens`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          selectedFirstScreen,
          selectedDetailPlan,
          selectedMainImage,
          selectedDetailStyleIndex,
        }),
      });
      await refreshProject();
      // 跳转到生图工作台
      setActivePanel('workspace');
      toast.success('文案方案已确认');
    } catch {
      toast.error('确认方案失败');
    } finally {
      setConfirming(false);
    }
  };

  // Phase 4+5: 生成图片（支持修改意见 + 参考图选项）
  const handleGenerate = async (screenIndex: number, instruction?: string, customSize?: { width: number; height: number }, referenceOptions?: ScreenReferenceOptions, customReferencePath?: string | null) => {
    if (!project) return;
    setGenerating(true);
    try {
      const res = await fetch(`/api/projects/${project.id}/generate`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ screenIndex, instruction, customSize, referenceOptions, customReferencePath }),
      });
      if (!res.ok) {
        const err = await res.json();
        toast.error(err.error || '生成失败');
      }
      await refreshProject();
    } catch {
      toast.error('生成请求失败');
    } finally {
      setGenerating(false);
    }
  };

  // 首屏确认
  const handleApproveFirstScreen = async () => {
    if (!project) return;
    try {
      const res = await fetch(`/api/projects/${project.id}/first-screen`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'approve' }),
      });
      if (!res.ok) {
        const err = await res.json();
        toast.error(err.error || '确认失败');
      }
      await refreshProject();
    } catch {
      toast.error('确认请求失败');
    }
  };

  const handleApproveScreen = async (screenIndex: number) => {
    if (!project) return;
    try {
      const res = await fetch(`/api/projects/${project.id}/screens`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ screenIndex, status: 'APPROVED' }),
      });
      if (!res.ok) {
        const err = await res.json();
        toast.error(err.error || '确认失败');
      } else {
        toast.success('已通过');
      }
      await refreshProject();
    } catch {
      toast.error('确认请求失败');
    }
  };

  // 更新项目设置
  const handleUpdateProject = async (updates: Partial<Project>) => {
    if (!project) return;
    try {
      const res = await fetch(`/api/projects/${project.id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(updates),
      });
      if (res.ok) {
        await refreshProject();
      }
    } catch {
      // ignore
    }
  };

  if (loading) {
    return (
      <div className="h-screen flex items-center justify-center bg-panel">
        <div className="text-center">
          <div className="w-8 h-8 border-2 border-ink border-t-transparent rounded-full animate-spin mx-auto mb-3" />
          <p className="text-sm text-neutral-400">加载工作台...</p>
        </div>
      </div>
    );
  }

  if (!project) {
    return (
      <div className="h-screen flex items-center justify-center bg-panel">
        <p className="text-sm text-berry">项目加载失败，请刷新重试</p>
      </div>
    );
  }

  // 判断各面板是否解锁
  const hasAssets = projectAssets.length > 0;
  const hasIdentity = project.completedPhases.includes('IDENTITY_ANALYZED');
  const hasCopyPlan = project.completedPhases.includes('COPY_PLANNED');
  const isFirstScreenApproved = project.firstScreenApproved;

  return (
    <div className="h-screen flex bg-panel overflow-hidden">
      <Sidebar
        activePanel={activePanel}
        onPanelChange={setActivePanel}
        project={project}
        hasAssets={hasAssets}
        hasIdentity={hasIdentity}
        hasCopyPlan={hasCopyPlan}
        isFirstScreenApproved={isFirstScreenApproved}
        userAccount={userAccount}
        isAdmin={isAdmin}
      />
      <main className="flex-1 overflow-y-auto">
        <div className="max-w-[1200px] mx-auto p-6">
          {/* 所有面板保持挂载，CSS hidden 切换 — 防止生成/上传等长时间操作中断 */}
          <div className={activePanel === 'workspace' ? '' : 'hidden'}>
            <WorkspacePanel
              project={project}
              projectAssets={projectAssets}
              projectScreens={projectScreens}
              onRefresh={refreshProject}
              onAnalyze={handleAnalyze}
              analyzing={analyzing}
              copyPlanning={copyPlanning}
              onCopyPlan={handleCopyPlan}
              onConfirmCopyPlan={handleConfirmCopyPlan}
              confirming={confirming}
              generating={generating}
              onGenerate={handleGenerate}
              onApproveFirstScreen={handleApproveFirstScreen}
              onApproveScreen={handleApproveScreen}
              onApplyTemplate={handleStyleScene}
              styleScening={styleScening}
              hasAssets={hasAssets}
              hasCopyPlan={hasCopyPlan}
            />
          </div>
          {activePanel === 'auto-design' && (
            <AutoDesignPanel
              project={project}
              screens={projectScreens}
              assets={projectAssets}
              onRefresh={refreshProject}
              generating={generating}
            />
          )}
          <div className={activePanel === 'export' ? '' : 'hidden'}>
            <ExportPanel
              projectId={project.id}
              locked={!isFirstScreenApproved}
            />
          </div>
          <div className={activePanel === 'style-template' ? '' : 'hidden'}>
            <StyleTemplatePanel
              currentTemplateId={project.currentTemplateId}
              onSelectTemplate={(templateId) => handleStyleScene(templateId)}
              onApplyToGenerate={(templateId) => {
                handleStyleScene(templateId);
                setActivePanel('workspace');
              }}
            />
          </div>
          <div className={activePanel === 'prompt-editor' ? '' : 'hidden'}>
            <PromptEditorPanel />
          </div>
          <div className={activePanel === 'history' ? '' : 'hidden'}>
            <HistoryPanel
              projectId={project.id}
              onRestore={refreshProject}
            />
          </div>
          <div className={activePanel === 'staff-management' ? '' : 'hidden'}>
            <StaffManagementPanel />
          </div>
        </div>
      </main>
    </div>
  );
}
