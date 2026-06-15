'use client';

import { useState } from 'react';
import {
  UploadCloud, Layout, Zap, Download,
  Palette, Clock, Settings2,
  ChevronLeft, ChevronRight, Shield, LogOut, Users,
} from 'lucide-react';
import type { Project, NavPanel } from '@/lib/types';

interface SidebarProps {
  activePanel: NavPanel;
  onPanelChange: (panel: NavPanel) => void;
  project: Project;
  hasAssets: boolean;
  hasIdentity: boolean;
  hasCopyPlan: boolean;
  isFirstScreenApproved: boolean;
  userAccount?: string;
  isAdmin?: boolean;
}

interface NavItem {
  id: NavPanel;
  label: string;
  icon: React.ReactNode;
  group: 'workflow' | 'resource' | 'admin';
  requiredPhase?: string;
  adminOnly?: boolean;
}

const NAV_ITEMS: NavItem[] = [
  { id: 'workspace', label: '工作台', icon: <Layout className="w-4 h-4" />, group: 'workflow' },
  { id: 'auto-design', label: '自动化设计', icon: <Zap className="w-4 h-4" />, group: 'workflow' },
  { id: 'export', label: '导出', icon: <Download className="w-4 h-4" />, group: 'workflow', requiredPhase: 'FIRST_SCREEN_APPROVED' },
  { id: 'style-template', label: '风格模板', icon: <Palette className="w-4 h-4" />, group: 'resource' },
  { id: 'prompt-editor', label: '文案提示词', icon: <Settings2 className="w-4 h-4" />, group: 'resource' },
  { id: 'history', label: '历史记录', icon: <Clock className="w-4 h-4" />, group: 'resource' },
  { id: 'staff-management', label: '管理员工', icon: <Users className="w-4 h-4" />, group: 'admin', adminOnly: true },
];

export default function Sidebar({
  activePanel,
  onPanelChange,
  project,
  hasAssets,
  hasIdentity,
  hasCopyPlan,
  isFirstScreenApproved,
  userAccount,
  isAdmin,
}: SidebarProps) {
  const [collapsed, setCollapsed] = useState(false);

  const isItemEnabled = (item: NavItem): boolean => {
    if (!item.requiredPhase) return true;
    switch (item.requiredPhase) {
      case 'ASSETS_UPLOADED': return hasAssets;
      case 'IDENTITY_ANALYZED': return hasIdentity;
      case 'COPY_PLANNED': return hasCopyPlan;
      case 'FIRST_SCREEN_APPROVED': return isFirstScreenApproved;
      default: return true;
    }
  };

  // Filter items: admin-only items only shown to admins
  const visibleItems = NAV_ITEMS.filter((i) => !i.adminOnly || isAdmin);
  const workflowItems = visibleItems.filter((i) => i.group === 'workflow');
  const resourceItems = visibleItems.filter((i) => i.group === 'resource');
  const adminItems = visibleItems.filter((i) => i.group === 'admin');

  const stepIndex = workflowItems.findIndex((i) => i.id === activePanel);

  const renderNavItem = (item: NavItem, idx?: number) => {
    const enabled = isItemEnabled(item);
    const isActive = activePanel === item.id;
    const isCompleted =
      (item.id === 'workspace' && isFirstScreenApproved) ||
      (item.id === 'auto-design' && isFirstScreenApproved) ||
      (item.id === 'export' && isFirstScreenApproved);

    return (
      <button
        key={item.id}
        onClick={() => onPanelChange(item.id)}
        className={`
          w-full flex items-center gap-3 rounded-md px-3 py-2.5 text-sm font-medium transition-colors
          ${isActive
            ? 'bg-[#333] text-white'
            : enabled
              ? 'text-[#a3a3a3] hover:text-white hover:bg-[#2a2a2a]'
              : 'text-[#525252] hover:text-[#a3a3a3] hover:bg-[#2a2a2a]'
          }
        `}
        title={collapsed ? item.label : undefined}
      >
        <span className={`shrink-0 ${isActive ? 'text-[#51634d]' : isCompleted ? 'text-[#51634d]' : ''}`}>
          {isCompleted && !isActive && idx !== undefined ? (
            <span className="w-4 h-4 rounded-full bg-[#51634d] text-white text-[10px] flex items-center justify-center font-bold">
              {idx + 1}
            </span>
          ) : (
            item.icon
          )}
        </span>
        {!collapsed && (
          <>
            <span className="truncate">{item.label}</span>
            {!enabled && (
              <span className="ml-auto w-1.5 h-1.5 rounded-full bg-[#525252]" />
            )}
          </>
        )}
      </button>
    );
  };

  return (
    <aside
      style={{ backgroundColor: '#1a1a1a', borderRight: '1px solid #333' }}
      className={`h-screen flex flex-col shrink-0 transition-all duration-300 ${
        collapsed ? 'w-[72px]' : 'w-[260px]'
      }`}
    >
      {/* Header */}
      <div className="flex items-center justify-between px-4 h-14 border-b border-[#333] shrink-0">
        {!collapsed && (
          <h1 className="text-sm font-bold text-white truncate">
            MK设计师
          </h1>
        )}
        <button
          className="w-7 h-7 rounded flex items-center justify-center text-[#a3a3a3] hover:text-white hover:bg-white/10 transition-colors ml-auto"
          onClick={() => setCollapsed(!collapsed)}
        >
          {collapsed ? <ChevronRight className="w-4 h-4" /> : <ChevronLeft className="w-4 h-4" />}
        </button>
      </div>

      {/* Workflow Section */}
      <div className="flex-1 overflow-y-auto py-3">
        {!collapsed && (
          <p className="px-4 mb-2 text-[10px] font-semibold uppercase tracking-wider text-[#a3a3a3]">
            工作流
          </p>
        )}
        <nav className="space-y-0.5 px-2">
          {workflowItems.map((item, idx) => renderNavItem(item, idx))}
        </nav>

        {!collapsed && (
          <p className="px-4 mt-5 mb-2 text-[10px] font-semibold uppercase tracking-wider text-[#a3a3a3]">
            资源
          </p>
        )}
        <nav className="space-y-0.5 px-2">
          {resourceItems.map((item) => renderNavItem(item))}
        </nav>

        {/* Admin Section */}
        {isAdmin && adminItems.length > 0 && (
          <>
            {!collapsed && (
              <p className="px-4 mt-5 mb-2 text-[10px] font-semibold uppercase tracking-wider text-[#51634d]">
                管理
              </p>
            )}
            <nav className="space-y-0.5 px-2">
              {adminItems.map((item) => renderNavItem(item))}
            </nav>
          </>
        )}
      </div>

      {/* Footer - User Info */}
      {!collapsed && (
        <div className="px-4 py-3 border-t border-[#333] shrink-0 space-y-2">
          {userAccount && (
            <div className="flex items-center justify-between">
              <p className="text-xs text-[#a3a3a3] truncate flex-1">{userAccount}</p>
              <button
                onClick={async () => {
                  await fetch('/api/auth/signout', { method: 'POST' });
                  document.cookie = 'sb-access-token=; path=/; max-age=0';
                  document.cookie = 'sb-refresh-token=; path=/; max-age=0';
                  window.location.href = '/login';
                }}
                className="text-[10px] text-[#666] hover:text-white ml-2 shrink-0"
              >
                退出
              </button>
            </div>
          )}
          {isAdmin && (
            <div className="flex items-center gap-1.5">
              <Shield className="w-3 h-3 text-[#51634d]" />
              <span className="text-[10px] text-[#51634d]">管理员</span>
            </div>
          )}
          <p className="text-[10px] text-[#a3a3a3] mt-0.5">
            {project.platform} · {project.aspectRatio} · {project.screenCount}屏
          </p>
        </div>
      )}
      {collapsed && (
        <div className="py-3 border-t border-[#333] shrink-0 flex flex-col items-center gap-2">
          {isAdmin && <Shield className="w-3 h-3 text-[#51634d]" />}
          <button
            onClick={async () => {
              await fetch('/api/auth/signout', { method: 'POST' });
              document.cookie = 'sb-access-token=; path=/; max-age=0';
              document.cookie = 'sb-refresh-token=; path=/; max-age=0';
              window.location.href = '/login';
            }}
            className="text-[#666] hover:text-white"
            title="退出"
          >
            <LogOut className="w-3.5 h-3.5" />
          </button>
        </div>
      )}
    </aside>
  );
}
