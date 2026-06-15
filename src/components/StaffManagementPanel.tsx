'use client';

import { useState, useEffect, useCallback } from 'react';
import { toast } from 'sonner';
import {
  Users, UserPlus, Trash2, Calendar, Shield, Search,
  Loader2, AlertTriangle, X,
} from 'lucide-react';

interface StaffUser {
  id: string;
  account: string;
  created_at: string;
  last_sign_in_at: string | null;
  role: string;
  projectCount: number;
}

interface AddAccountForm {
  account: string;
  password: string;
  confirmPassword: string;
}

export default function StaffManagementPanel() {
  const [staff, setStaff] = useState<StaffUser[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState('');
  const [showAddForm, setShowAddForm] = useState(false);
  const [addForm, setAddForm] = useState<AddAccountForm>({ account: '', password: '', confirmPassword: '' });
  const [adding, setAdding] = useState(false);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [showDeleteConfirm, setShowDeleteConfirm] = useState<string | null>(null);

  const fetchStaff = useCallback(async () => {
    try {
      setLoading(true);
      const res = await fetch('/api/staff');
      if (res.status === 403) {
        toast.error('无管理员权限');
        return;
      }
      const data = await res.json();
      if (data.error) {
        toast.error(data.error);
        return;
      }
      setStaff(data.staff || []);
    } catch {
      toast.error('获取员工列表失败');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchStaff();
  }, [fetchStaff]);

  const handleAddAccount = async (e: React.FormEvent) => {
    e.preventDefault();
    if (addForm.password !== addForm.confirmPassword) {
      toast.error('两次输入的密码不一致');
      return;
    }
    if (addForm.password.length < 3) {
      toast.error('密码至少3位');
      return;
    }
    if (!addForm.account.trim()) {
      toast.error('请输入账号');
      return;
    }

    setAdding(true);
    try {
      const res = await fetch('/api/staff', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          account: addForm.account,
          password: addForm.password,
        }),
      });
      const data = await res.json();
      if (data.error) {
        toast.error(data.error);
        return;
      }
      toast.success(`账号 ${addForm.account} 添加成功`);
      setAddForm({ account: '', password: '', confirmPassword: '' });
      setShowAddForm(false);
      fetchStaff();
    } catch {
      toast.error('添加账号失败');
    } finally {
      setAdding(false);
    }
  };

  const handleDeleteAccount = async (userId: string) => {
    setDeletingId(userId);
    try {
      const res = await fetch('/api/staff', {
        method: 'DELETE',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ userId }),
      });
      const data = await res.json();
      if (data.error) {
        toast.error(data.error);
        return;
      }
      toast.success('账号已删除');
      setShowDeleteConfirm(null);
      fetchStaff();
    } catch {
      toast.error('删除账号失败');
    } finally {
      setDeletingId(null);
    }
  };

  const filteredStaff = staff.filter((s) =>
    s.account.toLowerCase().includes(searchQuery.toLowerCase())
  );

  if (loading) {
    return (
      <div className="flex items-center justify-center py-20">
        <Loader2 className="w-6 h-6 text-[#51634d] animate-spin" />
        <span className="ml-3 text-[#737373]">加载员工列表...</span>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 bg-[#51634d]/10 rounded-lg flex items-center justify-center">
            <Users className="w-5 h-5 text-[#51634d]" />
          </div>
          <div>
            <h2 className="text-lg font-semibold text-[#171717]">管理员工</h2>
            <p className="text-sm text-[#737373]">添加和管理团队成员账号</p>
          </div>
        </div>
        <button
          onClick={() => setShowAddForm(!showAddForm)}
          className="flex items-center gap-2 px-4 py-2 bg-[#51634d] text-white rounded-lg hover:bg-[#3f4f3a] transition-colors text-sm font-medium"
        >
          <UserPlus className="w-4 h-4" />
          添加账号
        </button>
      </div>

      {/* Add Account Form */}
      {showAddForm && (
        <div className="bg-white rounded-xl border border-[#e5e5e5] p-6">
          <div className="flex items-center justify-between mb-4">
            <h3 className="text-base font-semibold text-[#171717]">添加新账号</h3>
            <button
              onClick={() => setShowAddForm(false)}
              className="text-[#a3a3a3] hover:text-[#171717] transition-colors"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
          <form onSubmit={handleAddAccount} className="space-y-4">
            <div>
              <label className="block text-sm font-medium text-[#525252] mb-1.5">账号名</label>
              <input
                type="text"
                value={addForm.account}
                onChange={(e) => setAddForm({ ...addForm, account: e.target.value })}
                required
                placeholder="输入账号名（如：zhangsan）"
                className="w-full max-w-md px-4 py-2.5 rounded-lg border border-[#d4d4d4] bg-white text-[#171717] placeholder-[#a3a3a3] focus:outline-none focus:ring-2 focus:ring-[#51634d] focus:border-transparent transition text-sm"
              />
              <p className="text-[11px] text-[#a3a3a3] mt-1">员工登录时输入此账号名即可</p>
            </div>
            <div className="flex gap-4">
              <div className="flex-1 max-w-xs">
                <label className="block text-sm font-medium text-[#525252] mb-1.5">密码</label>
                <input
                  type="password"
                  value={addForm.password}
                  onChange={(e) => setAddForm({ ...addForm, password: e.target.value })}
                  required
                  placeholder="设置密码"
                  className="w-full px-4 py-2.5 rounded-lg border border-[#d4d4d4] bg-white text-[#171717] placeholder-[#a3a3a3] focus:outline-none focus:ring-2 focus:ring-[#51634d] focus:border-transparent transition text-sm"
                />
              </div>
              <div className="flex-1 max-w-xs">
                <label className="block text-sm font-medium text-[#525252] mb-1.5">确认密码</label>
                <input
                  type="password"
                  value={addForm.confirmPassword}
                  onChange={(e) => setAddForm({ ...addForm, confirmPassword: e.target.value })}
                  required
                  placeholder="再次输入密码"
                  className="w-full px-4 py-2.5 rounded-lg border border-[#d4d4d4] bg-white text-[#171717] placeholder-[#a3a3a3] focus:outline-none focus:ring-2 focus:ring-[#51634d] focus:border-transparent transition text-sm"
                />
              </div>
            </div>
            <div className="flex gap-3">
              <button
                type="submit"
                disabled={adding}
                className="px-6 py-2 bg-[#51634d] text-white rounded-lg hover:bg-[#3f4f3a] transition-colors text-sm font-medium disabled:opacity-50"
              >
                {adding ? '添加中...' : '确认添加'}
              </button>
              <button
                type="button"
                onClick={() => setShowAddForm(false)}
                className="px-6 py-2 border border-[#d4d4d4] text-[#525252] rounded-lg hover:bg-[#fafaf7] transition-colors text-sm"
              >
                取消
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Search */}
      <div className="relative">
        <Search className="w-4 h-4 text-[#a3a3a3] absolute left-3 top-1/2 -translate-y-1/2" />
        <input
          type="text"
          value={searchQuery}
          onChange={(e) => setSearchQuery(e.target.value)}
          placeholder="搜索账号..."
          className="w-full max-w-sm pl-10 pr-4 py-2.5 rounded-lg border border-[#d4d4d4] bg-white text-[#171717] placeholder-[#a3a3a3] focus:outline-none focus:ring-2 focus:ring-[#51634d] focus:border-transparent transition text-sm"
        />
      </div>

      {/* Staff Stats */}
      <div className="grid grid-cols-2 gap-4">
        <div className="bg-white rounded-xl p-4 border border-[#e5e5e5]">
          <p className="text-sm text-[#737373]">总账号数</p>
          <p className="text-2xl font-bold text-[#171717] mt-1">{staff.length}</p>
        </div>
        <div className="bg-white rounded-xl p-4 border border-[#e5e5e5]">
          <p className="text-sm text-[#737373]">管理员数</p>
          <p className="text-2xl font-bold text-[#51634d] mt-1">
            {staff.filter((s) => s.role === 'admin').length}
          </p>
        </div>
      </div>

      {/* Staff List */}
      <div className="bg-white rounded-xl border border-[#e5e5e5]">
        <div className="p-4 border-b border-[#e5e5e5] flex items-center justify-between">
          <h3 className="text-base font-semibold text-[#171717]">账号列表</h3>
          <span className="text-xs text-[#a3a3a3]">{filteredStaff.length} 个账号</span>
        </div>
        <div className="divide-y divide-[#f0f0f0]">
          {filteredStaff.length === 0 ? (
            <div className="py-12 text-center text-[#a3a3a3]">
              <Users className="w-10 h-10 mx-auto mb-3 text-[#d4d4d4]" />
              <p className="text-sm">暂无账号</p>
            </div>
          ) : (
            filteredStaff.map((user) => (
              <div key={user.id} className="flex items-center gap-4 px-4 py-3 hover:bg-[#fafaf7] transition-colors">
                {/* Avatar */}
                <div className="w-9 h-9 rounded-full bg-[#51634d]/10 flex items-center justify-center shrink-0">
                  <span className="text-sm font-medium text-[#51634d]">
                    {user.account.charAt(0).toUpperCase()}
                  </span>
                </div>

                {/* Info */}
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2">
                    <span className="text-sm font-medium text-[#171717] truncate">
                      {user.account}
                    </span>
                    {user.role === 'admin' && (
                      <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded text-[10px] font-medium bg-[#51634d]/10 text-[#51634d]">
                        <Shield className="w-3 h-3" />
                        管理员
                      </span>
                    )}
                  </div>
                  <div className="flex items-center gap-3 mt-0.5">
                    <span className="flex items-center gap-1 text-[11px] text-[#a3a3a3]">
                      <Calendar className="w-3 h-3" />
                      {new Date(user.created_at).toLocaleDateString('zh-CN')}
                    </span>
                    {user.last_sign_in_at && (
                      <span className="text-[11px] text-[#a3a3a3]">
                        最近登录 {new Date(user.last_sign_in_at).toLocaleDateString('zh-CN')}
                      </span>
                    )}
                  </div>
                </div>

                {/* Project count */}
                <span className="text-xs text-[#a3a3a3]">
                  {user.projectCount} 个项目
                </span>

                {/* Actions */}
                {user.role !== 'admin' && (
                  <div className="shrink-0">
                    {showDeleteConfirm === user.id ? (
                      <div className="flex items-center gap-2">
                        <span className="text-xs text-red-500 flex items-center gap-1">
                          <AlertTriangle className="w-3 h-3" />
                          确认删除?
                        </span>
                        <button
                          onClick={() => handleDeleteAccount(user.id)}
                          disabled={deletingId === user.id}
                          className="px-3 py-1 text-xs bg-red-500 text-white rounded hover:bg-red-600 transition-colors disabled:opacity-50"
                        >
                          {deletingId === user.id ? '删除中...' : '确认'}
                        </button>
                        <button
                          onClick={() => setShowDeleteConfirm(null)}
                          className="px-3 py-1 text-xs border border-[#d4d4d4] text-[#525252] rounded hover:bg-[#fafaf7] transition-colors"
                        >
                          取消
                        </button>
                      </div>
                    ) : (
                      <button
                        onClick={() => setShowDeleteConfirm(user.id)}
                        className="p-2 text-[#a3a3a3] hover:text-red-500 hover:bg-red-50 rounded-lg transition-colors"
                        title="删除账号"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    )}
                  </div>
                )}
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  );
}
