#!/bin/bash
set -Eeuo pipefail

COZE_WORKSPACE_PATH="${COZE_WORKSPACE_PATH:-$(pwd)}"
PORT="${PORT:-5000}"
DEPLOY_RUN_PORT="${DEPLOY_RUN_PORT:-${PORT}}"

cd "${COZE_WORKSPACE_PATH}"

echo "Starting HTTP service on port ${DEPLOY_RUN_PORT}..."
PORT=${DEPLOY_RUN_PORT} NODE_ENV=production node dist/server.js
