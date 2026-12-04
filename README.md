# OfferVia — 面试助手

一个面向求职者的本地面试练习工具，涵盖算法刷题、LLM 大模型八股、智力题三大模块，接入 AI 实现判题、评价和提示功能。

---

## 功能特性

刷题分为四类手撕与理论题：**LeetCode 算法题**、**LLM 手撕实现**、**LLM 八股**、**智力题**。

### 📐 LeetCode 算法题库
- 内置 Monaco 编辑器，支持 TypeScript、JavaScript、Python、Java、C++ 五种语言
- 分步揭示：提示 → 参考题解
- 题解支持多语言，可切换语言查看，代码带语法高亮（内置题目提供 TypeScript + Python）
- **AI 评价**：从正确性、时间/空间复杂度、代码质量、改进建议五个维度评分
- **AI 提示**：引导性提示，不直接给答案

### 🧩 LLM 手撕实现
大模型组件与训练算法的手写实现题，默认 Python / PyTorch：

- 多头注意力（MHA）与因果掩码注意力
- LoRA 低秩适配层
- LayerNorm 与 RMSNorm
- KV Cache 增量解码
- PPO 策略更新核心

与 LeetCode 一样支持代码编辑、AI 评价和 AI 提示。

### 🧠 LLM 大模型八股
覆盖大模型核心知识点，包括：
- Transformer 架构（Scaled Dot-Product Attention、Multi-Head Attention）
- 预训练与微调（LoRA、RLHF / SFT / PPO 完整流程）
- RAG 检索增强生成
- Prompt Engineering 技巧（CoT、Few-shot、ReAct 等）
- KV Cache 与推理优化
- LLM 评估方法论

功能：输入自己的回答 → **AI 评价**（覆盖度、准确性、深度评分）+ **AI 提示**（关键词引导）+ 查看参考答案

### 📊 做题记录

每个模块显示掌握进度（如 `3/8`），题目列表用状态点区分：

- 灰色淡点 — 未做
- 空心绿环 — 练习过（AI 评价/评价后自动记录）
- 绿色实心 — 已掌握（手动标记，可取消）

记录保存在本地，重启后保留。

### 📥 自定义题库

点侧边栏「导入题库」，支持两种方式：

**从文档导入** — 粘贴或选择 `.txt` / `.md` 文件，AI 从内容中提取题目：

1. 提供文档内容（上限约 4 万字符）
2. 点「AI 解析」，模型把内容分成算法题、LLM 手撕题、八股题、智力题四类
3. 预览按类型分组显示提取结果
4. 确认导入后即可在侧边栏使用

**用一句话生成** — 无需准备文档，直接描述需求，AI 依据自身知识生成题目：

```
帮我导入 LeetCode Hot 100 里最经典的几道题
生成 10 道 Transformer 常见面试题
我需要手写实现相关的题目
```

单次最多生成 8 道，可重复导入补齐——**已存在的题目会被自动跳过**，连续导入不会重复。

**备份与恢复** — 导入的自定义题库保存在本机，换电脑或重装前可以导出备份：

- 导出：把全部自定义题目写成 JSON 文件（通过系统保存对话框选择位置）
- 导入：读取备份文件并合并到现有题库，内容相同的题目自动跳过，可反复导入

两种导入方式共用的能力：题目与内置题一样支持 AI 评价、评价与提示；字段缺失时自动补默认值；输出被截断时会提示分批。

### 🎨 主题

深色 / 浅色双主题，侧边栏底部一键切换，选择会保存在本地并在下次启动时恢复。首次启动跟随系统偏好。原生窗口标题栏会同步切换。

### 🎯 智力题
涵盖数学推理、逻辑推理、概率（蒙提霍尔）、费米估算四类，共 8 题。

功能：写解题思路 → **AI 评价**（结论正确性、思路严密性评分）+ **AI 提示**（切入角度）+ 揭示解析

---

## AI 接入

支持 **Anthropic** 和 **OpenAI 兼容**两种格式，可在设置中灵活配置。

| 设置项 | 说明 |
|--------|------|
| Base URL | 填域名即可，带不带 `/v1` 都能正确拼接；兼容代理和第三方接口 |
| API Key | Windows 桌面端使用系统加密保存，浏览器开发模式使用本地 `localStorage` |
| 模型选择 | 点「从接口获取」自动拉取该 Key 实际可用的模型列表（支持搜索过滤），也可手动输入 |

接口格式（Anthropic / OpenAI）在后台自动识别，无需选择或配置：先看地址特征（含 `/anthropic` 或 `anthropic.` 判定为 Anthropic，含 `openai`/`azure`/`openrouter` 判定为 OpenAI），无法判断时向 `/v1/messages` 和 `/v1/chat/completions` 各发一个探测请求（使用不存在的模型名，返回 400 即说明该路由存在，不产生生成开销），识别结果随配置保存。

模型列表通过 `/v1/models` 端点获取，Anthropic 与 OpenAI 两种格式均已适配；返回结果有几十上百个模型时会自动出现搜索框，获取后默认选中列表第一个模型。

**网络请求架构：** 桌面客户端的所有 API 请求都由 Electron 主进程（`net.fetch`）发起，不受浏览器跨域（CORS）限制，并自动遵循系统代理设置。浏览器开发模式下则受 CORS 限制，部分接口（如 OpenAI 官方 API）可能无法访问。

### 常见问题

**获取模型失败怎么办？** 错误提示会指出具体原因：

| 提示 | 处理方式 |
|------|----------|
| `API Key 无效或已过期（401）` | 检查 Key 是否完整、是否属于该服务商 |
| `接口路径不存在（404）` | 检查 Base URL，注意多数服务填到域名即可，无需带 `/v1` |
| `域名无法解析` | Base URL 拼写错误，或本机 DNS / 网络不通 |
| `连接超时` | 该域名在当前网络不可达，需开启代理（客户端会自动使用系统代理） |
| `请求被浏览器拦截` | 正在浏览器中运行，请改用桌面客户端 |

**兼容的国产大模型（OpenAI 格式）：**

| 服务 | Base URL |
|------|----------|
| DeepSeek | `https://api.deepseek.com` |
| 通义千问 | `https://dashscope.aliyuncs.com/compatible-mode` |
| Moonshot | `https://api.moonshot.cn` |
| 硅基流动 | `https://api.siliconflow.cn` |

---

## 本地运行

**环境要求：** Node.js 18+

```bash
# 安装依赖
npm install

# 启动开发服务器
npm run dev
```

打开 http://localhost:5173，点击左侧"API 设置"填入 API Key 后即可使用全部 AI 功能。

```bash
# 构建生产版本
npm run build
```

---

## 打包成桌面应用（Windows exe）

无需每次用 npm 启动，可打包为独立 exe，双击即可运行。

```bash
# 开发模式（Electron 窗口 + Vite 热更新）
npm run electron:dev

# 打包 exe
npm run electron:build
```

**国内网络说明：** 首次打包需下载 Electron 二进制和 NSIS 工具，如遇超时请先设置镜像：

```bash
export ELECTRON_MIRROR="https://npmmirror.com/mirrors/electron/"
export ELECTRON_BUILDER_BINARIES_MIRROR="https://npmmirror.com/mirrors/electron-builder-binaries/"
npm run electron:build
```

**产物位置（`release/`，已加入 .gitignore）：**

| 文件 | 说明 |
|------|------|
| `release/OfferVia Setup 0.1.0.exe` | 安装程序（约 117MB），可选安装目录、创建桌面快捷方式 |
| `release/win-unpacked/OfferVia.exe` | 免安装版（约 239MB），可直接运行 |

打包后的应用内置 Chromium 和 Node.js，目标机器无需安装任何运行时。

### 自动发布

推送 `v*` 格式的 tag 会触发 GitHub Actions 自动构建，并把安装包发布到对应的 Release：

```bash
git tag v0.2.0
git push origin v0.2.0
```

工作流（`.github/workflows/release.yml`）在 `windows-latest` 上安装依赖、从 tag 同步版本号、构建前端并调用 electron-builder 打包，产物同时上传为 Actions artifact。也可以在 Actions 页面手动触发（手动触发只构建上传 artifact，不创建 Release）。

**应用图标：** 图标由 `scripts/make-icon.ps1`（GDI+ 绘制）和 `scripts/pack-ico.cjs`（多尺寸打包）生成，输出 `public/icon.ico` 和 `public/icon.png`：

```bash
npm run icon     # 重新生成图标
```

图标为深色圆角方块 + 薄荷绿 V 形标识，包含 16/24/32/48/64/128/256 七种尺寸，16px 下仍可辨识。修改 `scripts/make-icon.ps1` 中的颜色和路径参数即可调整设计。

---

## 技术栈

- **框架**：React 18 + TypeScript + Vite
- **桌面端**：Electron 45 + electron-builder（打包 Windows exe）
- **编辑器**：Monaco Editor（VS Code 同款内核）
- **样式**：纯 CSS，CSS 变量主题系统，深色风格
- **字体**：Space Mono（代码/标题）+ DM Sans（正文）
- **AI**：Anthropic Messages API / OpenAI Chat Completions API（直接从客户端调用）

---

## 目录结构

```
electron/
├── main.cjs                 # Electron 主进程（窗口创建、API 请求代理）
└── preload.cjs              # 向渲染进程暴露受限的请求桥接

src/
├── components/
│   ├── Sidebar.tsx          # 左侧导航
│   ├── LeetCodeView.tsx     # 算法题视图
│   ├── BaguView.tsx         # 八股题视图
│   ├── BrainTeaserView.tsx  # 智力题视图
│   └── SettingsModal.tsx    # AI 设置弹窗
├── data/
│   ├── leetcode.ts          # 算法题数据
│   ├── bagu.ts              # 八股题数据
│   └── brainTeasers.ts      # 智力题数据
└── services/
    ├── ai.ts                # AI 调用（判题/评价/提示/文档解析）
    ├── models.ts            # 从接口拉取可用模型列表
    ├── detect.ts            # 自动识别接口是 Anthropic 还是 OpenAI 格式
    ├── library.ts           # 题库合并（内置 + 导入）
    ├── progress.ts          # 做题记录存储
    ├── http.ts              # 统一请求层（桌面走 IPC，浏览器回退 fetch）
    └── config.ts            # API 配置存储与端点拼接

release/                     # 打包产物（git 忽略）
dist/                        # 前端构建产物（git 忽略）
```

---

## 安全说明

- Windows 桌面端通过 Electron `safeStorage` 加密 API Key，并在启动时迁移旧版明文配置。
- AI 评价、评价、提示与导入使用设置中的服务，界面会显示内容发送的目标主机。
- `.gitignore` 已排除 `.env`、`node_modules/`、`dist/` 等敏感路径
- 代码库中无任何硬编码凭证
