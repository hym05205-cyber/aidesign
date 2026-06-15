'use client';

import { useState } from 'react';
import { toast } from 'sonner';
import { Download } from 'lucide-react';

interface ExportPanelProps {
  projectId: string;
  locked: boolean;
}

export default function ExportPanel({ projectId, locked }: ExportPanelProps) {
  const [exporting, setExporting] = useState(false);

  if (locked) {
    return (
      <div className="space-y-5">
        <div>
          <h2 className="text-2xl font-bold text-ink">导出</h2>
          <p className="text-sm text-neutral-500 mt-1">打包下载所有生成的图片和提示词</p>
        </div>
        <div className="panel p-5">
          <div className="border border-dashed border-brass rounded-md p-8 text-center">
            <Download className="w-10 h-10 text-brass mx-auto mb-3" />
            <p className="text-sm text-brass font-medium">请先生成并确认图片</p>
            <p className="text-xs text-neutral-400 mt-1">至少确认首屏后可导出</p>
          </div>
        </div>
      </div>
    );
  }

  const handleExport = async () => {
    setExporting(true);
    try {
      const res = await fetch(`/api/projects/${projectId}/export`);
      if (!res.ok) throw new Error('导出失败');
      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = 'export.zip';
      a.click();
      URL.revokeObjectURL(url);
    } catch {
      toast.error('导出失败，请重试');
    } finally {
      setExporting(false);
    }
  };

  return (
    <div className="space-y-5">
      <div>
        <h2 className="text-2xl font-bold text-ink">导出</h2>
        <p className="text-sm text-neutral-500 mt-1">打包下载所有生成的图片和提示词</p>
      </div>

      <div className="panel p-5">
        <p className="text-sm text-neutral-600 mb-4">
          ZIP 包含每屏 clean.png、final.png、prompt.json、copy.json。
        </p>
        <button
          className="btn btn-primary"
          disabled={exporting}
          onClick={handleExport}
        >
          <Download className="w-4 h-4" />
          {exporting ? '打包中...' : '打包导出 ZIP'}
        </button>
      </div>
    </div>
  );
}
