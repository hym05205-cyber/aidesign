'use client';

import { useState } from 'react';

export default function LoginPage() {
  const [isLogin, setIsLogin] = useState(true);
  const [account, setAccount] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

  const setCookie = (name: string, value: string, maxAge: number) => {
    document.cookie = `${name}=${value}; path=/; max-age=${maxAge}; SameSite=Lax`;
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setSuccess('');
    setLoading(true);

    try {
      if (isLogin) {
        const res = await fetch('/api/auth/login', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ account, password, action: 'login' }),
        });
        const data = await res.json();
        if (data.error) {
          setError(data.error);
          return;
        }
        // Set cookies from client side as fallback
        // (server also sets them via Set-Cookie, but proxy may strip headers)
        if (data.tokens) {
          setCookie('sb-access-token', data.tokens.accessToken, data.tokens.expiresIn);
          setCookie('sb-refresh-token', data.tokens.refreshToken, 365 * 24 * 3600);
        }
        // Login successful, redirect to home
        window.location.href = '/';
      } else {
        if (password !== confirmPassword) {
          setError('两次输入的密码不一致');
          return;
        }
        if (password.length < 3) {
          setError('密码至少3位');
          return;
        }
        const res = await fetch('/api/auth/login', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ account, password, action: 'register' }),
        });
        const data = await res.json();
        if (data.error) {
          setError(data.error);
          return;
        }
        setSuccess('注册成功，请登录');
        setIsLogin(true);
        setPassword('');
        setConfirmPassword('');
      }
    } catch {
      setError('网络错误，请重试');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center bg-[#f7f7f2]">
      <div className="w-full max-w-md">
        {/* Logo */}
        <div className="text-center mb-8">
          <h1 className="text-3xl font-bold text-[#171717]">MK设计师</h1>
          <p className="text-[#737373] mt-2 text-sm">电商设计生图工作台</p>
        </div>

        {/* Card */}
        <div className="bg-white rounded-2xl shadow-sm border border-[#e5e5e5] p-8">
          <h2 className="text-xl font-semibold text-[#171717] mb-6">
            {isLogin ? '登录' : '注册'}
          </h2>

          {error && (
            <div className="mb-4 p-3 rounded-lg bg-red-50 text-red-600 text-sm border border-red-200">
              {error}
            </div>
          )}
          {success && (
            <div className="mb-4 p-3 rounded-lg bg-green-50 text-green-600 text-sm border border-green-200">
              {success}
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label className="block text-sm font-medium text-[#525252] mb-1.5">账号</label>
              <input
                type="text"
                value={account}
                onChange={(e) => setAccount(e.target.value)}
                required
                placeholder="请输入账号"
                className="w-full px-4 py-2.5 rounded-lg border border-[#d4d4d4] bg-white text-[#171717] placeholder-[#a3a3a3] focus:outline-none focus:ring-2 focus:ring-[#51634d] focus:border-transparent transition"
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-[#525252] mb-1.5">密码</label>
              <input
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                required
                placeholder="请输入密码"
                className="w-full px-4 py-2.5 rounded-lg border border-[#d4d4d4] bg-white text-[#171717] placeholder-[#a3a3a3] focus:outline-none focus:ring-2 focus:ring-[#51634d] focus:border-transparent transition"
              />
            </div>
            {!isLogin && (
              <div>
                <label className="block text-sm font-medium text-[#525252] mb-1.5">确认密码</label>
                <input
                  type="password"
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  required
                  placeholder="再次输入密码"
                  className="w-full px-4 py-2.5 rounded-lg border border-[#d4d4d4] bg-white text-[#171717] placeholder-[#a3a3a3] focus:outline-none focus:ring-2 focus:ring-[#51634d] focus:border-transparent transition"
                />
              </div>
            )}
            <button
              type="submit"
              disabled={loading}
              className="w-full py-2.5 bg-[#51634d] text-white rounded-lg font-medium hover:bg-[#3f4f3a] transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
            >
              {loading ? '处理中...' : isLogin ? '登录' : '注册'}
            </button>
          </form>

          <div className="mt-6 text-center">
            <button
              onClick={() => { setIsLogin(!isLogin); setError(''); setSuccess(''); }}
              className="text-sm text-[#51634d] hover:underline"
            >
              {isLogin ? '没有账号？立即注册' : '已有账号？去登录'}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
