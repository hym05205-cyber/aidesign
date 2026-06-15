# 部署指南

## 环境要求

- Node.js 24+
- pnpm 9+
- 至少 2GB 内存

## 方式一：直接部署

### 1. 安装依赖

```bash
pnpm install
```

### 2. 配置环境变量

```bash
cp .env.example .env.local
# 编辑 .env.local，填入你的 API Key
```

必填项：
| 变量 | 说明 | 示例 |
|------|------|------|
| LLM_API_KEY | 文案模型 API 密钥 | sk-xxx |
| LLM_BASE_URL | 文案模型 API 地址 | https://api.deepseek.com |
| LLM_MODEL | 文案模型名称 | deepseek-chat |
| LLM_VISION_API_KEY | 视觉模型 API 密钥 | sk-xxx |
| LLM_VISION_BASE_URL | 视觉模型 API 地址 | https://api.openai.com |
| LLM_VISION_MODEL | 视觉模型名称 | gpt-4o |
| LLM_IMAGE_API_KEY | 图片生成 API 密钥 | sk-xxx |
| LLM_IMAGE_BASE_URL | 图片生成 API 地址 | https://api.openai.com |
| LLM_IMAGE_MODEL | 图片生成模型名称 | gpt-image-2 |

### 3. 构建

```bash
pnpm next build
pnpm tsup src/server.ts --format cjs --platform node --target node20 --outDir dist --no-splitting --no-minify
```

### 4. 启动

```bash
NODE_ENV=production PORT=5000 node dist/server.js
```

访问 http://localhost:5000

---

## 方式二：Docker 部署

### 1. 构建镜像

```bash
docker build -t ecom-design-studio .
```

### 2. 运行容器

```bash
docker run -d \
  --name ecom-design-studio \
  -p 5000:5000 \
  --env-file .env.local \
  -v ecom-data:/app/.data \
  -v ecom-uploads:/app/public/uploads \
  ecom-design-studio
```

### 3. 数据持久化

- `/app/.data` — 项目数据（JSON 持久化存储）
- `/app/public/uploads` — 上传的产品图片和生成的图片

建议使用 Docker Volume 挂载，避免容器重建时数据丢失。

---

## 方式三：Vercel / Railway 等云平台

本项目是标准 Next.js 应用，支持部署到任何兼容 Next.js 的平台。

**注意**：
1. 需要在平台的环境变量设置中配置所有 `LLM_*` 变量
2. `server.ts` 自定义服务器模式不支持 Vercel，Vercel 部署时需删除 `server.ts`，使用 Next.js 默认的 `next start`
3. 文件上传功能在 Vercel 上受限于 Serverless 函数大小限制，建议使用 Railway / Fly.io 等支持长运行进程的平台

---

## 开发模式

```bash
pnpm install
pnpm dev
```

访问 http://localhost:5000，支持热更新。

---

## 目录说明

| 目录 | 用途 | 持久化 |
|------|------|--------|
| `.data/` | 项目数据存储 (store.json) | 需要持久化 |
| `public/uploads/` | 上传的产品图 + 生成的图片 | 需要持久化 |
| `.data/prompts-custom.json` | 自定义提示词 | 可选持久化 |

---

## API 接口清单

| 路由 | 方法 | 说明 |
|------|------|------|
| /api/projects | GET/POST | 项目列表 / 创建项目 |
| /api/projects/[id] | GET/PATCH | 项目详情 / 更新 |
| /api/projects/[id]/analyze | POST | 产品分析 (LLM) |
| /api/projects/[id]/style-scene | POST | 风格场景 (LLM) |
| /api/projects/[id]/copy-plan | POST | 文案规划 FABE (LLM) |
| /api/projects/[id]/assemble-prompt | POST | 组装生图提示词 |
| /api/projects/[id]/optimize-prompt | POST | AI 优化提示词 (LLM) |
| /api/projects/[id]/generate | POST | 图片生成 |
| /api/projects/[id]/first-screen | POST | 首屏确认 |
| /api/projects/[id]/upload | POST | 上传资产 |
| /api/projects/[id]/screens | PATCH | 更新屏幕数据 |
| /api/prompts | GET/POST | 读取/更新提示词 |
| /api/placeholder/[size] | GET | SVG 占位图 |
