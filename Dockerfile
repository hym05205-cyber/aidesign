# ============================================================
# 电商设计生图工作台 - Dockerfile
# ============================================================
# 构建镜像: docker build -t ecom-design-studio .
# 运行容器: docker run -p 5000:5000 --env-file .env.local ecom-design-studio
# ============================================================

FROM node:24-alpine AS base
RUN corepack enable && corepack prepare pnpm@9 --activate
WORKDIR /app

# ---- 依赖安装 ----
FROM base AS deps
COPY package.json pnpm-lock.yaml ./
RUN pnpm install --frozen-lockfile --prefer-offline

# ---- 构建 ----
FROM base AS builder
COPY --from=deps /app/node_modules ./node_modules
COPY . .

# 构建 Next.js + tsup
RUN pnpm next build && \
    pnpm tsup src/server.ts --format cjs --platform node --target node20 --outDir dist --no-splitting --no-minify

# ---- 生产运行 ----
FROM base AS runner
ENV NODE_ENV=production
ENV PORT=5000

# 创建非 root 用户
RUN addgroup --system --gid 1001 nodejs && \
    adduser --system --uid 1001 nextjs

# 复制构建产物
COPY --from=builder /app/dist ./dist
COPY --from=builder /app/.next ./.next
COPY --from=builder /app/public ./public
COPY --from=builder /app/package.json ./package.json
COPY --from=builder /app/node_modules ./node_modules
COPY --from=builder /app/scripts ./scripts

# 创建数据目录（持久化存储）
RUN mkdir -p /app/.data && chown nextjs:nodejs /app/.data

USER nextjs

EXPOSE 5000

# 数据持久化卷
VOLUME ["/app/.data", "/app/public/uploads"]

CMD ["node", "dist/server.js"]
