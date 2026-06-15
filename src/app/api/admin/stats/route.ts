import { NextRequest, NextResponse } from 'next/server';
import { createClient as createServerClient } from '@/lib/supabase-server';

export async function GET(request: NextRequest) {
  try {
    const supabase = await createServerClient();
    const { data: { user } } = await supabase.auth.getUser();

    if (!user) {
      return NextResponse.json({ error: '未登录' }, { status: 401 });
    }

    // 检查管理员
    const { data: adminRecord } = await supabase
      .from('admin_users')
      .select('role')
      .eq('user_id', user.id)
      .single();

    if (!adminRecord) {
      return NextResponse.json({ error: '无管理员权限' }, { status: 403 });
    }

    // 统计数据
    const [projectsResult, usersResult] = await Promise.all([
      supabase.from('projects').select('id, user_id, created_at', { count: 'exact' }),
      supabase.auth.admin.listUsers(),
    ]);

    const totalProjects = projectsResult.count || 0;
    const totalUsers = usersResult.data?.users?.length || 0;

    // 按用户统计项目数
    const userProjectCounts: Record<string, number> = {};
    (projectsResult.data || []).forEach((p: Record<string, unknown>) => {
      const uid = p.user_id as string;
      userProjectCounts[uid] = (userProjectCounts[uid] || 0) + 1;
    });

    const users = ((usersResult.data?.users || []) as Record<string, unknown>[]).map((u) => ({
      id: String(u.id),
      email: String(u.email),
      created_at: String(u.created_at),
      last_sign_in_at: u.last_sign_in_at ? String(u.last_sign_in_at) : null,
      projectCount: userProjectCounts[String(u.id)] || 0,
    }));

    return NextResponse.json({
      totalUsers,
      totalProjects,
      users,
    });
  } catch (e) {
    return NextResponse.json({ error: '服务器错误' }, { status: 500 });
  }
}
