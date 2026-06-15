#!/bin/bash
set -Eeuo pipefail

# ============================================================
# MK设计师 - 独立部署构建脚本
# ============================================================

cd "$(dirname "$0")/.."

# 检查 .env.local
if [ ! -f ".env.local" ]; then
  echo "⚠️  未找到 .env.local 文件！"
  echo "请复制 .env.example 并填入配置："
  echo "  cp .env.example .env.local"
  echo ""
  exit 1
fi

echo "Installing dependencies..."
pnpm install --frozen-lockfile

echo "Building the Next.js project..."
pnpm next build

echo "Bundling server with tsup..."
pnpm tsup src/server.ts --format cjs --platform node --target node20 --outDir dist --no-splitting --no-minify

echo "✅ Build completed successfully!"
echo "Run 'bash scripts/start-standalone.sh' to start the production server."
