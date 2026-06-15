import { NextRequest, NextResponse } from 'next/server';
import { getProject, updateProject, addAsset, deleteAsset } from '@/lib/store';
import type { AssetType } from '@/lib/types';
import { writeFile, mkdir } from 'fs/promises';
import { join } from 'path';
import { existsSync } from 'fs';

function generateId(): string {
  return Math.random().toString(36).substring(2, 10) + Date.now().toString(36);
}

// POST /api/projects/[id]/upload — 上传资产
export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;
  const project = getProject(id);
  if (!project) {
    return NextResponse.json({ error: '项目不存在' }, { status: 404 });
  }

  try {
    const formData = await request.formData();
    const files = formData.getAll('files') as File[];
    const assetType = (formData.get('assetType') as string) || 'OTHER';

    const savedAssets = [];

    // 确保上传目录存在
    const uploadDir = join(process.cwd(), 'public', 'uploads', id);
    if (!existsSync(uploadDir)) {
      await mkdir(uploadDir, { recursive: true });
    }

    for (const file of files) {
      // 生成唯一文件名避免冲突
      const ext = file.name.split('.').pop() || 'png';
      const uniqueName = `${generateId()}.${ext}`;
      const filePath = join(uploadDir, uniqueName);

      // 将文件实际写入 public/uploads/{projectId}/ 目录
      const buffer = Buffer.from(await file.arrayBuffer());
      await writeFile(filePath, buffer);

      // 通过 store 的 addAsset 存储（自动生成 id/projectId/createdAt）
      const asset = addAsset(id, {
        type: assetType as AssetType,
        filename: file.name,
        path: `/uploads/${id}/${uniqueName}`,
        mimeType: file.type,
        width: 0,
        height: 0,
      });
      savedAssets.push(asset);
    }

    // 更新项目状态
    if (project.status === 'EMPTY' && savedAssets.length > 0) {
      updateProject(id, {
        status: 'ASSETS_UPLOADED',
        completedPhases: [...new Set([...project.completedPhases, 'ASSETS_UPLOADED'])],
      });
    }

    return NextResponse.json({ assets: savedAssets }, { status: 201 });
  } catch (error) {
    console.error('Upload error:', error);
    return NextResponse.json({ error: '上传失败' }, { status: 500 });
  }
}

// DELETE /api/projects/[id]/upload?assetId=xxx — 删除单个资产
export async function DELETE(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;
  const assetId = request.nextUrl.searchParams.get('assetId');
  if (!assetId) {
    return NextResponse.json({ error: '缺少 assetId' }, { status: 400 });
  }
  const ok = deleteAsset(id, assetId);
  if (!ok) {
    return NextResponse.json({ error: '资产不存在' }, { status: 404 });
  }
  return NextResponse.json({ success: true });
}
