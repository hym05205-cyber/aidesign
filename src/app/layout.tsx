import type { Metadata } from 'next';
import { Toaster } from 'sonner';
import { SupabaseEnvProvider } from '@/lib/supabase-env';
import './globals.css';

export const metadata: Metadata = {
  title: 'MK设计师',
  description: 'AI 驱动的电商详情页与海报设计生成平台',
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="zh-CN">
      <body className="antialiased min-h-screen bg-panel">
        <SupabaseEnvProvider>
          {children}
        </SupabaseEnvProvider>
        <Toaster position="top-center" richColors closeButton />
      </body>
    </html>
  );
}
