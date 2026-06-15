# ============================================================
# MK设计师 - 独立部署指南
# ============================================================

## 简介

MK设计师是一款电商设计生图工作台，帮助电商从业者通过 AI 生成产品详情页和海报。

核心流程：上传资料 → 文案规划(FABE) → 生图工作台 → 导出

## 环境要求

- **Node.js** >= 20
- **pnpm** >= 9.0.0（`npm install -g pnpm`）
- **Supabase 账号**（用于登录和多用户支持）
- **DeepSeek API Key**（用于文案生成）
- 可选：视觉模型 API Key、图片生成模型 API Key

## 快速开始

### 1. 克隆项目

```bash
cd mk-designer
```

### 2. 配置环境变量

```bash
cp .env.example .env.local
```

编辑 `.env.local`，填入你的实际 API 密钥：

- `LLM_API_KEY`: DeepSeek API 密钥（必需）
- `LLM_BASE_URL`: DeepSeek API 地址（必需）
- `SUPABASE_URL`: Supabase 项目 URL（必需）
- `SUPABASE_ANON_KEY`: Supabase 匿名密钥（必需）
- `SUPABASE_SERVICE_ROLE_KEY`: Supabase 服务端密钥（必需）

### 3. 安装依赖

```bash
pnpm install
```

### 4. 初始化 Supabase 数据库

在 Supabase 控制台的 SQL Editor 中执行以下 SQL：

```sql
-- 项目表
CREATE TABLE IF NOT EXISTS projects (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL,
  name TEXT NOT NULL DEFAULT '未命名项目',
  product_info JSONB DEFAULT '{}',
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- 资产表（上传的图片等）
CREATE TABLE IF NOT EXISTS assets (
  id TEXT PRIMARY KEY,
  project_id TEXT NOT NULL REFERENCES projects(id) ON DELETE CASCADE,
  type TEXT NOT NULL,
  path TEXT NOT NULL,
  original_name TEXT,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- 屏幕表（生成的图片）
CREATE TABLE IF NOT EXISTS screens (
  id TEXT PRIMARY KEY,
  project_id TEXT NOT NULL REFERENCES projects(id) ON DELETE CASCADE,
  screen_type TEXT NOT NULL,
  index INTEGER NOT NULL DEFAULT 0,
  plan_index INTEGER DEFAULT 0,
  copy_text JSONB DEFAULT '{}',
  clean_prompt TEXT,
  image_url TEXT,
  reference_options JSONB DEFAULT '{}',
  custom_reference_path TEXT,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- 自动化设计会话
CREATE TABLE IF NOT EXISTS auto_design_sessions (
  id TEXT PRIMARY KEY,
  project_id TEXT NOT NULL REFERENCES projects(id) ON DELETE CASCADE,
  competitor_images JSONB DEFAULT '[]',
  product_images JSONB DEFAULT '[]',
  detail_page_count INTEGER DEFAULT 5,
  analyses JSONB DEFAULT '[]',
  overall_style JSONB DEFAULT '{}',
  screens JSONB DEFAULT '[]',
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- 管理员表
CREATE TABLE IF NOT EXISTS admin_users (
  user_id TEXT PRIMARY KEY,
  role TEXT NOT NULL DEFAULT 'admin',
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- 启用 RLS
ALTER TABLE projects ENABLE ROW LEVEL SECURITY;
ALTER TABLE assets ENABLE ROW LEVEL SECURITY;
ALTER TABLE screens ENABLE ROW LEVEL SECURITY;
ALTER TABLE auto_design_sessions ENABLE ROW LEVEL SECURITY;

-- RLS 策略
CREATE POLICY "Users can view own projects" ON projects FOR SELECT USING (true);
CREATE POLICY "Users can insert projects" ON projects FOR INSERT WITH CHECK (true);
CREATE POLICY "Users can update projects" ON projects FOR UPDATE USING (true);
CREATE POLICY "Users can delete projects" ON projects FOR DELETE USING (true);

CREATE POLICY "Users can view own assets" ON assets FOR SELECT USING (true);
CREATE POLICY "Users can insert assets" ON assets FOR INSERT WITH CHECK (true);
CREATE POLICY "Users can delete assets" ON assets FOR DELETE USING (true);

CREATE POLICY "Users can view own screens" ON screens FOR SELECT USING (true);
CREATE POLICY "Users can insert screens" ON screens FOR INSERT WITH CHECK (true);
CREATE POLICY "Users can update screens" ON screens FOR UPDATE USING (true);
CREATE POLICY "Users can delete screens" ON screens FOR DELETE USING (true);

CREATE POLICY "Users can view own sessions" ON auto_design_sessions FOR SELECT USING (true);
CREATE POLICY "Users can insert sessions" ON auto_design_sessions FOR INSERT WITH CHECK (true);
CREATE POLICY "Users can update sessions" ON auto_design_sessions FOR UPDATE USING (true);
CREATE POLICY "Users can delete sessions" ON auto_design_sessions FOR DELETE USING (true);
```

### 5. 配置 Supabase Auth

在 Supabase 控制台：
1. 进入 Authentication → Providers
2. 启用 Email 登录
3. 关闭 "Confirm email"（开发环境，生产环境建议开启）
4. 设置 Site URL 为你的部署地址

### 6. 创建管理员账号

```bash
# 方式1：通过 Supabase 控制台创建用户，然后执行 SQL 添加管理员
# Authentication → Users → Add User → 输入邮箱和密码

# 方式2：通过 API 创建
# 先在网站注册账号，然后在 Supabase SQL Editor 执行：
# INSERT INTO admin_users (user_id, role) VALUES ('你的用户UUID', 'admin');
```

### 7. 启动开发服务器

```bash
pnpm dev
```

访问 http://localhost:5000

### 8. 生产构建和部署

```bash
# 构建
pnpm build

# 启动生产服务
PORT=5000 pnpm start
```

## 局域网部署

要让局域网内其他设备访问：

```bash
# 开发模式
HOSTNAME=0.0.0.0 PORT=5000 pnpm dev

# 生产模式
HOSTNAME=0.0.0.0 PORT=5000 node dist/server.js
```

其他设备访问 `http://你的IP:5000`

### 使用 PM2 守护进程（推荐）

```bash
npm install -g pm2

# 启动
HOSTNAME=0.0.0.0 PORT=5000 pm2 start dist/server.js --name mk-designer

# 查看状态
pm2 status

# 查看日志
pm2 logs mk-designer

# 开机自启
pm2 startup
pm2 save
```

### 使用 Docker（可选）

```dockerfile
FROM node:20-alpine
WORKDIR /app
RUN npm install -g pnpm
COPY package.json pnpm-lock.yaml ./
RUN pnpm install --frozen-lockfile
COPY . .
RUN pnpm build
EXPOSE 5000
ENV HOSTNAME=0.0.0.0
ENV PORT=5000
CMD ["node", "dist/server.js"]
```

```bash
docker build -t mk-designer .
docker run -d -p 5000:5000 --env-file .env.local --name mk-designer mk-designer
```

## 环境变量说明

| 变量名 | 必需 | 说明 |
|--------|------|------|
| LLM_API_KEY | 是 | DeepSeek API 密钥 |
| LLM_BASE_URL | 是 | DeepSeek API 地址 |
| LLM_MODEL | 否 | 文案模型名称（默认 deepseek-chat）|
| LLM_VISION_API_KEY | 否 | 视觉模型 API 密钥（不配置则降级到文本）|
| LLM_VISION_BASE_URL | 否 | 视觉模型 API 地址 |
| LLM_VISION_MODEL | 否 | 视觉模型名称（默认 gpt-4o-mini）|
| LLM_IMAGE_API_KEY | 否 | 图片生成 API 密钥 |
| LLM_IMAGE_BASE_URL | 否 | 图片生成 API 地址 |
| LLM_IMAGE_MODEL | 否 | 图片生成模型名称（默认 gpt-image-2）|
| SUPABASE_URL | 是 | Supabase 项目 URL |
| SUPABASE_ANON_KEY | 是 | Supabase 匿名密钥 |
| SUPABASE_SERVICE_ROLE_KEY | 是 | Supabase 服务端密钥 |
| PORT | 否 | 服务端口（默认 5000）|

## 项目结构

```
src/
├── app/                    # Next.js App Router 页面和 API
│   ├── page.tsx            # 工作台主页
│   ├── login/page.tsx      # 登录页
│   └── api/                # API 路由
├── components/             # React 组件
│   ├── Sidebar.tsx         # 侧边导航栏
│   ├── UploadPanel.tsx     # 上传资料面板
│   ├── CopyPlanPanel.tsx   # 文案规划面板
│   ├── GeneratePanel.tsx   # 生图工作台
│   └── StaffManagementPanel.tsx  # 员工管理面板
└── lib/                    # 工具库
    ├── llm.ts              # LLM 调用封装
    ├── store.ts            # 数据存储
    ├── types.ts            # 类型定义
    └── prompts.ts          # 提示词模板
```

## 技术栈

- Next.js 16 (App Router)
- React 19
- TypeScript 5
- Tailwind CSS 4
- shadcn/ui (Radix UI)
- Supabase (Auth + Database)
- DeepSeek / OpenAI API
