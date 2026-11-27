# OfferVia — 面试助手

一个面向求职者的本地面试练习工具，涵盖算法刷题、LLM 大模型八股、智力题三大模块，接入 AI 实现判题、评价和提示功能。

---

## 功能特性

### 📐 LeetCode 算法题库
- 题目列表支持难度筛选（Easy / Medium / Hard）和关键词搜索
- 内置 Monaco 编辑器，支持 TypeScript、JavaScript、Python、Java、C++ 五种语言
- 分步揭示：提示 → 参考题解
- **AI 判题**：从正确性、时间/空间复杂度、代码质量、改进建议五个维度评分
- **AI 提示**：引导性提示，不直接给答案

### 🧠 LLM 大模型八股
覆盖大模型核心知识点，包括：
- Transformer 架构（Scaled Dot-Product Attention、Multi-Head Attention）
- 预训练与微调（LoRA、RLHF / SFT / PPO 完整流程）
- RAG 检索增强生成
- Prompt Engineering 技巧（CoT、Few-shot、ReAct 等）
- KV Cache 与推理优化
- LLM 评估方法论

功能：输入自己的回答 → **AI 评价**（覆盖度、准确性、深度评分）+ **AI 提示**（关键词引导）+ 查看参考答案

### 🎯 智力题
涵盖数学推理、逻辑推理、概率（蒙提霍尔）、费米估算四类，共 8 题。

功能：写解题思路 → **AI 评价**（结论正确性、思路严密性评分）+ **AI 提示**（切入角度）+ 揭示解析

---

## AI 接入

支持 **Anthropic** 和 **OpenAI 兼容**两种格式，可在设置中灵活配置。

| 设置项 | 说明 |
|--------|------|
| API 提供商 | Anthropic / OpenAI 兼容格式切换 |
| Base URL | 支持修改，兼容代理和第三方接口 |
| API Key | 仅存本地 `localStorage`，不上传 |
| 模型选择 | 预设常用模型，或自定义输入任意模型名 |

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

## 技术栈

- **框架**：React 18 + TypeScript + Vite
- **编辑器**：Monaco Editor（VS Code 同款内核）
- **样式**：纯 CSS，CSS 变量主题系统，深色风格
- **字体**：Space Mono（代码/标题）+ DM Sans（正文）
- **AI**：Anthropic Messages API / OpenAI Chat Completions API（直接从浏览器调用）

---

## 目录结构

```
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
    ├── ai.ts                # AI 调用（判题/评价/提示）
    └── config.ts            # API 配置存储
```

---

## 安全说明

- API Key 仅存储在浏览器 `localStorage` 中，不写入代码，不上传任何服务器
- `.gitignore` 已排除 `.env`、`node_modules/`、`dist/` 等敏感路径
- 代码库中无任何硬编码凭证
