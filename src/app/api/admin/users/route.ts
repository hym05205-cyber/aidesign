import { NextRequest, NextResponse } from 'next/server';
import { createClient } from '@/lib/supabase-server';

export async function GET(request: NextRequest) {
  try {
    const supabase = await createClient();
    const { data: { user } } = await supabase.auth.getUser();

    if (!user) {
      return NextResponse.json({ error: '未登录' }, { status: 401 });
    }

    // 检查是否是管理员
    const { data: adminRecord } = await supabase
      .from('admin_users')
      .select('role')
      .eq('user_id', user.id)
      .single();

    if (!adminRecord) {
      return NextResponse.json({ error: '无管理员权限' }, { status: 403 });
    }

    // 获取所有注册用户
    const usersResult = await supabase.auth.admin.listUsers();

    if (usersResult.error) {
      return NextResponse.json({ error: '获取用户列表失败' }, { status: 500 });
    }

    const userList = ((usersResult.data?.users || []) as unknown as Record<string, unknown>[]).map((u) => ({
      id: String(u.id),
      email: String(u.email),
      created_at: String(u.created_at),
      last_sign_in_at: u.last_sign_in_at ? String(u.last_sign_in_at) : null,
      role: (u.user_metadata as Record<string, unknown>)?.role as string || 'user',
    }));

    return NextResponse.json({ users: userList });
  } catch (e) {
    return NextResponse.json({ error: '服务器错误' }, { status: 500 });
  }
}
