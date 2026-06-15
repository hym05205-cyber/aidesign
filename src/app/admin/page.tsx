'use client';

import { useState, useEffect, useCallback } from 'react';
import { useRouter } from 'next/navigation';
import { ArrowLeft, Users, FolderOpen, Shield, Mail, Calendar, LogIn } from 'lucide-react';

interface AdminUser {
  id: string;
  email: string;
  created_at: string;
  last_sign_in_at: string | null;
  projectCount: number;
}

interface AdminStats {
  totalUsers: number;
  totalProjects: number;
  users: AdminUser[];
}

export default function AdminPage() {
  const router = useRouter();
  const [stats, setStats] = useState<AdminStats | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [isAdmin, setIsAdmin] = useState(false);

  const fetchStats = useCallback(async () => {
    try {
      setLoading(true);
      const res = await fetch('/api/admin/stats');
      if (res.status === 403) {
        setError('无管理员权限');
        setIsAdmin(false);
        return;
      }
      if (res.status === 401) {
        router.push('/login');
        return;
      }
      const data = await res.json();
      if (data.error) {
        setError(data.error);
        return;
      }
      setStats(data);
      setIsAdmin(true);
    } catch {
      setError('获取统计数据失败');
    } finally {
      setLoading(false);
    }
  }, [router]);

  useEffect(() => {
    fetchStats();
  }, [fetchStats]);

  if (loading) {
    return (
      <div className="min-h-screen bg-[#f7f7f2] flex items-center justify-center">
        <div className="text-center">
          <div className="animate-spin w-8 h-8 border-2 border-[#51634d] border-t-transparent rounded-full mx-auto mb-4" />
          <p className="text-[#737373]">加载中...</p>
        </div>
      </div>
    );
  }

  if (!isAdmin) {
    return (
      <div className="min-h-screen bg-[#f7f7f2] flex items-center justify-center">
        <div className="text-center">
          <Shield className="w-12 h-12 text-red-400 mx-auto mb-4" />
          <h2 className="text-lg font-semibold text-[#171717] mb-2">无管理员权限</h2>
          <p className="text-[#737373] mb-4">{error || '您不是管理员，无法访问此页面'}</p>
          <button
            onClick={() => router.push('/')}
            className="px-4 py-2 bg-[#51634d] text-white rounded-lg hover:bg-[#3f4f3a] transition-colors"
          >
            返回首页
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#f7f7f2]">
      {/* Header */}
      <div className="bg-[#1a1a1a] text-white px-6 py-4">
        <div className="max-w-6xl mx-auto flex items-center gap-4">
          <button
            onClick={() => router.push('/')}
            className="p-2 hover:bg-white/10 rounded-lg transition-colors"
          >
            <ArrowLeft className="w-5 h-5" />
          </button>
          <div>
            <h1 className="text-lg font-semibold">管理员面板</h1>
            <p className="text-sm text-[#a3a3a3]">MK设计师 - 系统管理</p>
          </div>
        </div>
      </div>

      <div className="max-w-6xl mx-auto p-6">
        {/* Stats Overview */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mb-8">
          <div className="bg-white rounded-xl p-6 border border-[#e5e5e5]">
            <div className="flex items-center gap-3 mb-2">
              <div className="w-10 h-10 bg-[#51634d]/10 rounded-lg flex items-center justify-center">
                <Users className="w-5 h-5 text-[#51634d]" />
              </div>
              <div>
                <p className="text-sm text-[#737373]">总用户数</p>
                <p className="text-2xl font-bold text-[#171717]">{stats?.totalUsers || 0}</p>
              </div>
            </div>
          </div>
          <div className="bg-white rounded-xl p-6 border border-[#e5e5e5]">
            <div className="flex items-center gap-3 mb-2">
              <div className="w-10 h-10 bg-[#51634d]/10 rounded-lg flex items-center justify-center">
                <FolderOpen className="w-5 h-5 text-[#51634d]" />
              </div>
              <div>
                <p className="text-sm text-[#737373]">总项目数</p>
                <p className="text-2xl font-bold text-[#171717]">{stats?.totalProjects || 0}</p>
              </div>
            </div>
          </div>
        </div>

        {/* User List */}
        <div className="bg-white rounded-xl border border-[#e5e5e5]">
          <div className="p-4 border-b border-[#e5e5e5]">
            <h2 className="text-base font-semibold text-[#171717]">用户列表</h2>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full">
              <thead>
                <tr className="border-b border-[#e5e5e5] bg-[#fafaf7]">
                  <th className="text-left px-4 py-3 text-xs font-medium text-[#737373] uppercase">邮箱</th>
                  <th className="text-left px-4 py-3 text-xs font-medium text-[#737373] uppercase">注册时间</th>
                  <th className="text-left px-4 py-3 text-xs font-medium text-[#737373] uppercase">最后登录</th>
                  <th className="text-center px-4 py-3 text-xs font-medium text-[#737373] uppercase">项目数</th>
                </tr>
              </thead>
              <tbody>
                {stats?.users.map(user => (
                  <tr key={user.id} className="border-b border-[#f0f0f0] hover:bg-[#fafaf7] transition-colors">
                    <td className="px-4 py-3">
                      <div className="flex items-center gap-2">
                        <Mail className="w-4 h-4 text-[#a3a3a3]" />
                        <span className="text-sm text-[#171717]">{user.email}</span>
                      </div>
                    </td>
                    <td className="px-4 py-3">
                      <div className="flex items-center gap-2">
                        <Calendar className="w-4 h-4 text-[#a3a3a3]" />
                        <span className="text-sm text-[#737373]">
                          {new Date(user.created_at).toLocaleDateString('zh-CN')}
                        </span>
                      </div>
                    </td>
                    <td className="px-4 py-3">
                      <div className="flex items-center gap-2">
                        <LogIn className="w-4 h-4 text-[#a3a3a3]" />
                        <span className="text-sm text-[#737373]">
                          {user.last_sign_in_at
                            ? new Date(user.last_sign_in_at).toLocaleDateString('zh-CN')
                            : '从未登录'}
                        </span>
                      </div>
                    </td>
                    <td className="px-4 py-3 text-center">
                      <span className="inline-flex items-center justify-center w-8 h-8 rounded-full bg-[#51634d]/10 text-sm font-medium text-[#51634d]">
                        {user.projectCount}
                      </span>
                    </td>
                  </tr>
                ))}
                {(!stats?.users || stats.users.length === 0) && (
                  <tr>
                    <td colSpan={4} className="px-4 py-8 text-center text-[#a3a3a3]">
                      暂无注册用户
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </div>
  );
}
