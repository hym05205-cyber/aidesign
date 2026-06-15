import { NextRequest, NextResponse } from 'next/server';
import { getSupabaseClient, getSupabaseCredentials } from '@/storage/database/supabase-client';

export async function GET(request: NextRequest) {
  try {
    // Get access token from cookies
    const accessToken = request.cookies.get('sb-access-token')?.value;

    if (!accessToken) {
      return NextResponse.json({ user: null, isAdmin: false });
    }

    // Verify the token with Supabase
    const client = getSupabaseClient(accessToken);
    const { data: { user }, error } = await client.auth.getUser(accessToken);

    if (error || !user) {
      return NextResponse.json({ user: null, isAdmin: false });
    }

    // Check if admin
    let isAdmin = false;
    try {
      const adminClient = getSupabaseClient();
      const { data: adminRecord } = await adminClient
        .from('admin_users')
        .select('role')
        .eq('user_id', user.id)
        .single();
      isAdmin = !!adminRecord;
    } catch {
      // ignore
    }

    // Extract account name from email (remove @mk.com)
    const displayAccount = (user.email || '').replace('@mk.com', '');

    return NextResponse.json({
      user: { id: user.id, account: displayAccount || user.email },
      isAdmin,
    });
  } catch {
    return NextResponse.json({ user: null, isAdmin: false });
  }
}
