import { NextRequest, NextResponse } from 'next/server';

// GET /api/placeholder/[size] — 占位图片
export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ size: string }> }
) {
  const { size } = await params;
  const [w, h] = size.split('x').map(Number);
  const width = w || 9;
  const height = h || 16;

  // 生成 SVG 占位图
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${width * 40}" height="${height * 40}" viewBox="0 0 ${width * 40} ${height * 40}">
    <rect width="100%" height="100%" fill="#f5f5f5"/>
    <rect x="10%" y="10%" width="80%" height="80%" rx="8" fill="#e5e5e5" stroke="#d9d8ce" stroke-width="1"/>
    <text x="50%" y="45%" text-anchor="middle" fill="#a3a3a3" font-family="Arial" font-size="14">
      AI Generated
    </text>
    <text x="50%" y="60%" text-anchor="middle" fill="#a3a3a3" font-family="Arial" font-size="11">
      ${width}:${height} 占位图
    </text>
  </svg>`;

  return new NextResponse(svg, {
    headers: {
      'Content-Type': 'image/svg+xml',
      'Cache-Control': 'public, max-age=3600',
    },
  });
}
