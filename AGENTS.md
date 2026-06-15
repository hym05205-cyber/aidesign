# AGENTS.md

## 项目概览

电商设计生图工作台 — 帮助电商从业者通过 AI 生成产品详情页和海报。
用户一打开即看到完整工作台，左侧导航栏 + 右侧工作区。
核心流程：上传资料 → 文案规划(FABE) → 生图工作台 → 导出。

## 版本技术栈

- **Framework**: Next.js 16 (App Router)
- **Core**: React 19
- **Language**: TypeScript 5
- **UI**: shadcn/ui + Tailwind CSS 4
- **LLM**: coze-coding-dev-sdk (deepseek-v3-2-251201)
- **图片生成**: 预留 GPT Image 2 接口（generate API）

## 目录结构

```
├── src/
│   ├── app/
│   │   ├── page.tsx                              # 唯一页面 - 工作台（无入口页）
│   │   ├── layout.tsx                            # 全局布局
│   │   ├── globals.css                           # 全局样式 + 自定义色
│   │   └── api/
│   │       ├── projects/route.ts                 # POST 创建项目
│   │       ├── projects/[id]/route.ts            # GET/PATCH 项目详情
│   │       ├── projects/[id]/analyze/route.ts    # 产品分析 (LLM)
│   │       ├── projects/[id]/style-scene/route.ts # 风格场景 (LLM)
│   │       ├── projects/[id]/copy-plan/route.ts  # 文案规划 FABE (LLM)
│   │       ├── projects/[id]/assemble-prompt/route.ts # 组装提示词
│   │       ├── projects/[id]/optimize-prompt/route.ts # AI 优化提示词
│   │       ├── projects/[id]/generate/route.ts   # 图片生成（预留 GPT Image 2）
│   │       ├── projects/[id]/first-screen/route.ts # 首屏确认
│   │       ├── projects/[id]/upload/route.ts     # 上传资产
│   │       ├── projects/[id]/screens/route.ts    # PATCH 更新屏幕
│   │       └── placeholder/[size]/route.ts       # 占位图 SVG
│   ├── components/
│   │   ├── Sidebar.tsx              # 左侧导航栏（4步流程+3资源）
│   │   ├── UploadPanel.tsx          # 上传资料 + 项目基础信息
│   │   ├── CopyPlanPanel.tsx        # FABE文案规划（首屏3方案+详情页3风格+主图3参考）
│   │   ├── GeneratePanel.tsx        # 生图工作台（统一首屏+详情页+主图，含风格模板切换）
│   │   ├── StyleTemplatePanel.tsx   # 风格模板（预设+自定义，含提示词模板）
│   │   ├── ExportPanel.tsx          # 导出面板
│   │   ├── HistoryPanel.tsx         # 历史记录面板
│   │   └── ProjectSettingsPanel.tsx # 项目设置面板
│   └── lib/
│       ├── types.ts                 # 类型定义
│       ├── store.ts                 # 内存数据存储（开发用）
│       ├── templates.ts             # 风格模板数据（4大类17个预设）
│       ├── prompts.ts               # Phase 1-4 系统提示词
│       ├── llm.ts                   # LLM 调用封装 (coze-coding-dev-sdk)
│       └── utils.ts                 # 工具函数
├── DESIGN_SPEC_V2.md                # 完整设计规格书
└── DESIGN.md                        # 设计 Token 摘要
```

## 构建与测试

- 开发：`pnpm run dev`
- 构建：`pnpm run build`
- 类型检查：`pnpm ts-check`
- 代码检查：`pnpm lint --quiet`

## 代码风格指南

- TypeScript strict 模式
- 禁止隐式 any
- 函数参数和返回值必须标注类型
- React 17+ 不需要 `import React from 'react'`
- 服务端组件默认，客户端组件使用 `'use client'`
- LLM 调用必须通过 `@/lib/llm.ts` 的 `callLLM` 函数
- 使用 `coze-coding-dev-sdk` 的 `LLMClient.invoke()` 方法
- Header 转发使用 `HeaderUtils.extractForwardHeaders()`

## API 路由说明

| 路由 | 方法 | 说明 |
|------|------|------|
| /api/projects | POST | 创建项目 |
| /api/projects/default | GET | 获取默认项目（不存在则自动创建） |
| /api/projects/[id] | GET/PATCH | 获取/更新项目 |
| /api/projects/[id]/analyze | POST | 产品分析 (LLM) |
| /api/projects/[id]/style-scene | POST | 风格场景 (LLM) |
| /api/projects/[id]/copy-plan | POST | FABE文案规划 (LLM) |
| /api/projects/[id]/assemble-prompt | POST | 组装生图提示词 |
| /api/projects/[id]/optimize-prompt | POST | AI 优化提示词 (LLM) |
| /api/projects/[id]/generate | POST | 图片生成（预留 GPT Image 2） |
| /api/projects/[id]/first-screen | POST | 首屏确认 (action=approve) |
| /api/projects/[id]/upload | POST | 上传资产 (multipart) |
| /api/projects/[id]/screens | PATCH | 更新屏幕数据 |
| /api/placeholder/[size] | GET | SVG 占位图 |

## 核心流程

1. **上传资料**：填写产品信息 + 上传产品图
2. **文案规划**：AI 按 FABE 框架拆解 → 输出首屏3方案 + 详情页3风格 + 主图3参考
3. **生图工作台**：选文案 → 选风格模板 → 生成图片 → 确认/重出
4. **导出**：下载 ZIP

## 关键注意事项

- 用户一打开即看到工作台（`/`），无入口页
- 风格模板可在生图工作台内直接切换
- 数据存储当前使用内存 Map，服务重启数据丢失
- 图片生成接口预留了 GPT Image 2 接入点
- 风格模板定义在 `@/lib/templates.ts`，4 大类 17 个预设
- 系统提示词定义在 `@/lib/prompts.ts`，含 FABE 文案规划 prompt
