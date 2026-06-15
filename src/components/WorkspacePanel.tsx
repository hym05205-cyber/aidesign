'use client';

import type { Project, Asset, Screen, ScreenReferenceOptions } from '@/lib/types';
import UploadPanel from '@/components/UploadPanel';
import CopyPlanPanel from '@/components/CopyPlanPanel';
import GeneratePanel from '@/components/GeneratePanel';

interface WorkspacePanelProps {
  project: Project;
  projectAssets: Asset[];
  projectScreens: Screen[];
  onRefresh: () => void;
  // Upload
  onAnalyze: () => void;
  analyzing: boolean;
  // CopyPlan
  copyPlanning: boolean;
  onCopyPlan: () => void;
  onConfirmCopyPlan: (selectedFirstScreen: number, selectedDetailPlan: number, selectedMainImage: number, selectedDetailStyleIndex: number) => void;
  confirming: boolean;
  // Generate
  generating: boolean;
  onGenerate: (screenIndex: number, instruction?: string, customSize?: { width: number; height: number }, referenceOptions?: ScreenReferenceOptions, customReferencePath?: string | null) => void;
  onApproveFirstScreen: () => void;
  onApproveScreen: (screenIndex: number) => void;
  onApplyTemplate: (templateId: string) => void;
  styleScening: boolean;
  // Lock
  hasAssets: boolean;
  hasCopyPlan: boolean;
}

export default function WorkspacePanel({
  project, projectAssets, projectScreens, onRefresh,
  onAnalyze, analyzing,
  copyPlanning, onCopyPlan, onConfirmCopyPlan, confirming,
  generating, onGenerate, onApproveFirstScreen, onApproveScreen, onApplyTemplate, styleScening,
  hasAssets, hasCopyPlan,
}: WorkspacePanelProps) {
  return (
    <div className="space-y-0">
      {/* Step 1: 上传资料 */}
      <section id="workspace-upload">
        <UploadPanel
          project={project}
          assets={projectAssets}
          onAssetsChange={onRefresh}
          onAnalyze={onAnalyze}
          analyzing={analyzing}
          onApplyTemplate={onApplyTemplate}
          styleScening={styleScening}
        />
      </section>
      {/* Step 2: 文案规划 */}
      <section id="workspace-copy-plan" className="mt-6 pt-6 border-t border-line">
        <CopyPlanPanel
          project={project}
          screens={projectScreens}
          planning={copyPlanning}
          onPlan={onCopyPlan}
          onRefresh={onRefresh}
          locked={!hasAssets && !project.sellingPoints}
          onConfirm={onConfirmCopyPlan}
          confirming={confirming}
        />
      </section>
      {/* Step 3: 生图工作台 */}
      <section id="workspace-generate" className="mt-6 pt-6 border-t border-line">
        <GeneratePanel
          project={project}
          screens={projectScreens}
          assets={projectAssets}
          onGenerate={onGenerate}
          onApproveFirstScreen={onApproveFirstScreen}
          onApproveScreen={onApproveScreen}
          generating={generating}
          locked={!hasCopyPlan}
          onApplyTemplate={onApplyTemplate}
          styleScening={styleScening}
          onRefresh={onRefresh}
        />
      </section>
    </div>
  );
}
