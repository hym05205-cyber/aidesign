import { NextRequest, NextResponse } from 'next/server';
import { getSupabaseClient } from '@/storage/database/supabase-client';

/**
 * GET /api/staff - 获取员工列表（仅管理员）
 */
export async function GET(request: NextRequest) {
  try {
    const accessToken = request.cookies.get('sb-access-token')?.value;
    if (!accessToken) {
      return NextResponse.json({ error: '未登录' }, { status: 401 });
    }

    const client = getSupabaseClient(accessToken);
    const { data: { user }, error: authError } = await client.auth.getUser(accessToken);

    if (authError || !user) {
      return NextResponse.json({ error: '未登录' }, { status: 401 });
    }

    // Check admin
    const adminClient = getSupabaseClient();
    const { data: adminRecord } = await adminClient
      .from('admin_users')
      .select('role')
      .eq('user_id', user.id)
      .single();

    if (!adminRecord) {
      return NextResponse.json({ error: '无管理员权限' }, { status: 403 });
    }

    // Get all users
    const { data: usersData, error: usersError } = await adminClient.auth.admin.listUsers();

    if (usersError) {
      return NextResponse.json({ error: '获取用户列表失败' }, { status: 500 });
    }

    // Get admin user IDs
    const { data: adminUsers } = await adminClient
      .from('admin_users')
      .select('user_id, role');

    const adminMap = new Map<string, string>();
    (adminUsers || []).forEach((a: { user_id: string; role: string }) => {
      adminMap.set(a.user_id, a.role);
    });

    // Get project counts per user
    const { data: projectsData } = await adminClient
      .from('projects')
      .select('user_id');

    const projectCounts: Record<string, number> = {};
    (projectsData || []).forEach((p: { user_id: string | null }) => {
      if (p.user_id) {
        projectCounts[p.user_id] = (projectCounts[p.user_id] || 0) + 1;
      }
    });

    const staff = ((usersData?.users || []) as unknown as Record<string, unknown>[]).map((u) => ({
      id: String(u.id),
      account: String(u.email || '').replace('@mk.com', ''),
      created_at: String(u.created_at),
      last_sign_in_at: u.last_sign_in_at ? String(u.last_sign_in_at) : null,
      role: adminMap.get(String(u.id)) || 'user',
      projectCount: projectCounts[String(u.id)] || 0,
    }));

    return NextResponse.json({ staff });
  } catch {
    return NextResponse.json({ error: '服务器错误' }, { status: 500 });
  }
}

/**
 * POST /api/staff - 添加员工账号（仅管理员）
 */
export async function POST(request: NextRequest) {
  try {
    const accessToken = request.cookies.get('sb-access-token')?.value;
    if (!accessToken) {
      return NextResponse.json({ error: '未登录' }, { status: 401 });
    }

    const client = getSupabaseClient(accessToken);
    const { data: { user }, error: authError } = await client.auth.getUser(accessToken);

    if (authError || !user) {
      return NextResponse.json({ error: '未登录' }, { status: 401 });
    }

    const adminClient = getSupabaseClient();
    const { data: adminRecord } = await adminClient
      .from('admin_users')
      .select('role')
      .eq('user_id', user.id)
      .single();

    if (!adminRecord) {
      return NextResponse.json({ error: '无管理员权限' }, { status: 403 });
    }

    const body = await request.json() as { account: string; password: string };
    const { account, password } = body;

    if (!account || !password) {
      return NextResponse.json({ error: '账号和密码不能为空' }, { status: 400 });
    }

    if (password.length < 3) {
      return NextResponse.json({ error: '密码至少3位' }, { status: 400 });
    }

    // Normalize email: append @mk.com if no @
    const email = account.includes('@') ? account : `${account}@mk.com`;

    const { data: newUserData, error: createError } = await adminClient.auth.admin.createUser({
      email,
      password,
      email_confirm: true,
    });

    if (createError) {
      if (createError.message.includes('already registered') || createError.message.includes('already been registered')) {
        return NextResponse.json({ error: '该账号已存在' }, { status: 400 });
      }
      return NextResponse.json({ error: createError.message }, { status: 500 });
    }

    return NextResponse.json({
      success: true,
      user: {
        id: newUserData.user.id,
        account: (newUserData.user.email || '').replace('@mk.com', ''),
      },
    });
  } catch {
    return NextResponse.json({ error: '服务器错误' }, { status: 500 });
  }
}

/**
 * DELETE /api/staff - 删除员工账号（仅管理员）
 */
export async function DELETE(request: NextRequest) {
  try {
    const accessToken = request.cookies.get('sb-access-token')?.value;
    if (!accessToken) {
      return NextResponse.json({ error: '未登录' }, { status: 401 });
    }

    const client = getSupabaseClient(accessToken);
    const { data: { user }, error: authError } = await client.auth.getUser(accessToken);

    if (authError || !user) {
      return NextResponse.json({ error: '未登录' }, { status: 401 });
    }

    const adminClient = getSupabaseClient();
    const { data: adminRecord } = await adminClient
      .from('admin_users')
      .select('role')
      .eq('user_id', user.id)
      .single();

    if (!adminRecord) {
      return NextResponse.json({ error: '无管理员权限' }, { status: 403 });
    }

    const body = await request.json() as { userId: string };
    const { userId } = body;

    if (!userId) {
      return NextResponse.json({ error: '缺少用户ID' }, { status: 400 });
    }

    // Cannot delete admin users
    const { data: targetAdmin } = await adminClient
      .from('admin_users')
      .select('role')
      .eq('user_id', userId)
      .single();

    if (targetAdmin) {
      return NextResponse.json({ error: '不能删除管理员账号' }, { status: 400 });
    }

    const { error: deleteError } = await adminClient.auth.admin.deleteUser(userId);

    if (deleteError) {
      return NextResponse.json({ error: deleteError.message }, { status: 500 });
    }

    return NextResponse.json({ success: true });
  } catch {
    return NextResponse.json({ error: '服务器错误' }, { status: 500 });
  }
}
