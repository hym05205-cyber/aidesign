'use client';

import { useState, useEffect, useCallback } from 'react';
import { Users, BarChart3, Image, Layers, ChevronRight, Download, Calendar, TrendingUp, Eye, FileText, Package } from 'lucide-react';
import { toast } from 'sonner';

interface Member {
  id: string;
  name: string;
  avatar: string;
  totalImages: number;
  totalProjects: number;
  totalDetailPages: number;
  todayImages: number;
  imageTypes: { type: string; count: number }[];
  recentProjects: {
    id: string;
    name: string;
    productName: string;
    imageCount: number;
    updatedAt: string;
  }[];
}

interface MemberStatsPanelProps {
  projectId: string;
}

// Mock member data - would be replaced with real API data
const MOCK_MEMBERS: Member[] = [
  {
    id: 'm1',
    name: '设计师小王',
    avatar: 'W',
    totalImages: 48,
    totalProjects: 5,
    totalDetailPages: 18,
    todayImages: 8,
    imageTypes: [
      { type: '首屏图', count: 12 },
      { type: '详情页', count: 24 },
      { type: '主图', count: 12 },
    ],
    recentProjects: [
      { id: 'p1', name: '花洒项目', productName: 'Honeywell花洒', imageCount: 12, updatedAt: '2026-06-11' },
      { id: 'p2', name: '风扇项目', productName: '空气循环扇', imageCount: 8, updatedAt: '2026-06-10' },
    ],
  },
  {
    id: 'm2',
    name: '设计师小李',
    avatar: 'L',
    totalImages: 36,
    totalProjects: 4,
    totalDetailPages: 14,
    todayImages: 5,
    imageTypes: [
      { type: '首屏图', count: 8 },
      { type: '详情页', count: 20 },
      { type: '主图', count: 8 },
    ],
    recentProjects: [
      { id: 'p3', name: '净水器项目', productName: '智能净水器', imageCount: 10, updatedAt: '2026-06-11' },
    ],
  },
  {
    id: 'm3',
    name: '设计师小张',
    avatar: 'Z',
    totalImages: 22,
    totalProjects: 3,
    totalDetailPages: 9,
    todayImages: 3,
    imageTypes: [
      { type: '首屏图', count: 6 },
      { type: '详情页', count: 10 },
      { type: '主图', count: 6 },
    ],
    recentProjects: [
      { id: 'p4', name: '吸尘器项目', productName: '无线吸尘器', imageCount: 6, updatedAt: '2026-06-09' },
    ],
  },
];

export default function MemberStatsPanel({ projectId: _projectId }: MemberStatsPanelProps) {
  const [members] = useState<Member[]>(MOCK_MEMBERS);
  const [selectedMember, setSelectedMember] = useState<Member | null>(null);

  const totalImages = members.reduce((s, m) => s + m.totalImages, 0);
  const totalProjects = members.reduce((s, m) => s + m.totalProjects, 0);
  const totalToday = members.reduce((s, m) => s + m.todayImages, 0);

  const handleDownloadImage = async (url: string, filename: string) => {
    try {
      const response = await fetch(url);
      const blob = await response.blob();
      const blobUrl = window.URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = blobUrl;
      link.download = filename;
      link.click();
      window.URL.revokeObjectURL(blobUrl);
      toast.success('图片已下载');
    } catch {
      toast.error('下载失败');
    }
  };

  return (
    <div className="p-6 space-y-6">
      {/* Header */}
      <div>
        <h2 className="text-xl font-semibold text-ink">成员统计</h2>
        <p className="text-sm text-gray-500 mt-1">团队成员的生图数据和工作统计</p>
      </div>

      {/* Overview Stats */}
      <div className="grid grid-cols-3 gap-4">
        <div className="bg-white rounded-xl p-4 border border-gray-100">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-lg bg-moss/10 flex items-center justify-center">
              <Image className="w-5 h-5 text-moss" />
            </div>
            <div>
              <div className="text-2xl font-bold text-ink">{totalImages}</div>
              <div className="text-xs text-gray-500">累计生图</div>
            </div>
          </div>
        </div>
        <div className="bg-white rounded-xl p-4 border border-gray-100">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-lg bg-blue-50 flex items-center justify-center">
              <Package className="w-5 h-5 text-blue-500" />
            </div>
            <div>
              <div className="text-2xl font-bold text-ink">{totalProjects}</div>
              <div className="text-xs text-gray-500">项目总数</div>
            </div>
          </div>
        </div>
        <div className="bg-white rounded-xl p-4 border border-gray-100">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-lg bg-amber-50 flex items-center justify-center">
              <TrendingUp className="w-5 h-5 text-amber-500" />
            </div>
            <div>
              <div className="text-2xl font-bold text-ink">{totalToday}</div>
              <div className="text-xs text-gray-500">今日生图</div>
            </div>
          </div>
        </div>
      </div>

      {/* Member Cards */}
      <div>
        <h3 className="text-sm font-medium text-gray-500 mb-3">团队成员</h3>
        <div className="space-y-3">
          {members.map((member) => (
            <div
              key={member.id}
              className="bg-white rounded-xl border border-gray-100 overflow-hidden cursor-pointer hover:border-moss/30 transition-colors"
              onClick={() => setSelectedMember(selectedMember?.id === member.id ? null : member)}
            >
              {/* Member Header */}
              <div className="p-4 flex items-center justify-between">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-full bg-moss/10 flex items-center justify-center text-moss font-semibold text-sm">
                    {member.avatar}
                  </div>
                  <div>
                    <div className="font-medium text-ink">{member.name}</div>
                    <div className="text-xs text-gray-500">{member.totalProjects} 个项目 · {member.totalImages} 张图片</div>
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  <div className="text-right">
                    <div className="text-sm font-semibold text-moss">{member.todayImages}</div>
                    <div className="text-xs text-gray-400">今日</div>
                  </div>
                  <ChevronRight className={`w-4 h-4 text-gray-400 transition-transform ${selectedMember?.id === member.id ? 'rotate-90' : ''}`} />
                </div>
              </div>

              {/* Expanded Detail */}
              {selectedMember?.id === member.id && (
                <div className="border-t border-gray-100 p-4 space-y-4">
                  {/* Image Type Stats */}
                  <div>
                    <div className="text-xs font-medium text-gray-500 mb-2">图片类型分布</div>
                    <div className="flex gap-3">
                      {member.imageTypes.map((it) => (
                        <div key={it.type} className="flex-1 bg-gray-50 rounded-lg p-3 text-center">
                          <div className="text-lg font-bold text-ink">{it.count}</div>
                          <div className="text-xs text-gray-500">{it.type}</div>
                        </div>
                      ))}
                    </div>
                  </div>

                  {/* Detail Pages */}
                  <div className="flex items-center gap-2 text-sm">
                    <Layers className="w-4 h-4 text-gray-400" />
                    <span className="text-gray-500">详情页制作：</span>
                    <span className="font-medium text-ink">{member.totalDetailPages} 页</span>
                  </div>

                  {/* Recent Projects */}
                  <div>
                    <div className="text-xs font-medium text-gray-500 mb-2">最近项目</div>
                    <div className="space-y-2">
                      {member.recentProjects.map((proj) => (
                        <div key={proj.id} className="flex items-center justify-between bg-gray-50 rounded-lg p-3">
                          <div className="flex items-center gap-2">
                            <FileText className="w-4 h-4 text-gray-400" />
                            <div>
                              <div className="text-sm font-medium text-ink">{proj.productName}</div>
                              <div className="text-xs text-gray-400">{proj.name}</div>
                            </div>
                          </div>
                          <div className="flex items-center gap-3">
                            <div className="flex items-center gap-1 text-xs text-gray-500">
                              <Image className="w-3 h-3" />
                              {proj.imageCount}
                            </div>
                            <div className="flex items-center gap-1 text-xs text-gray-400">
                              <Calendar className="w-3 h-3" />
                              {proj.updatedAt}
                            </div>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>

                  {/* Action Buttons */}
                  <div className="flex gap-2 pt-2">
                    <button
                      className="flex-1 flex items-center justify-center gap-1.5 px-3 py-2 text-sm bg-moss text-white rounded-lg hover:bg-moss/90 transition-colors"
                      onClick={(e) => {
                        e.stopPropagation();
                        toast.info('查看成员所有图片（功能开发中）');
                      }}
                    >
                      <Eye className="w-4 h-4" />
                      查看图片库
                    </button>
                    <button
                      className="flex-1 flex items-center justify-center gap-1.5 px-3 py-2 text-sm bg-white border border-gray-200 text-ink rounded-lg hover:bg-gray-50 transition-colors"
                      onClick={(e) => {
                        e.stopPropagation();
                        handleDownloadImage('/api/placeholder/1x1', `${member.name}_统计报告`);
                      }}
                    >
                      <Download className="w-4 h-4" />
                      导出统计
                    </button>
                  </div>
                </div>
              )}
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
