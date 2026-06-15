#!/bin/bash
set -Eeuo pipefail

# ============================================================
# MK设计师 - 独立部署生产启动脚本
# ============================================================

PORT="${PORT:-5000}"
HOSTNAME="${HOSTNAME:-0.0.0.0}"

cd "$(dirname "$0")/.."

# 检查构建产物
if [ ! -f "dist/server.js" ]; then
  echo "⚠️  未找到构建产物！请先运行构建："
  echo "  bash scripts/build-standalone.sh"
  echo ""
  exit 1
fi

# 检查 .env.local
if [ ! -f ".env.local" ]; then
  echo "⚠️  未找到 .env.local 文件！"
  echo "请复制 .env.example 并填入配置："
  echo "  cp .env.example .env.local"
  echo ""
  exit 1
fi

echo "Starting MK设计师 production server on ${HOSTNAME}:${PORT}..."
PORT=${PORT} HOSTNAME=${HOSTNAME} NODE_ENV=production node dist/server.js
