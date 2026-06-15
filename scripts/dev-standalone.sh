#!/bin/bash
set -Eeuo pipefail

# ============================================================
# MK设计师 - 独立部署开发启动脚本
# ============================================================

PORT="${PORT:-5000}"
HOSTNAME="${HOSTNAME:-0.0.0.0}"

cd "$(dirname "$0")/.."

# 检查 .env.local
if [ ! -f ".env.local" ]; then
  echo "⚠️  未找到 .env.local 文件！"
  echo "请复制 .env.example 并填入配置："
  echo "  cp .env.example .env.local"
  echo ""
  exit 1
fi

echo "Starting MK设计师 dev server on ${HOSTNAME}:${PORT}..."
PORT=${PORT} HOSTNAME=${HOSTNAME} pnpm tsx watch src/server.ts
