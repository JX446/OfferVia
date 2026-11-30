import { getConfig, buildUrl } from './config'
import type { AiConfig } from './config'
import { httpRequest, describeHttpError, parseJson, isDesktop } from './http'
import type { HttpResponse } from './http'

export interface AiMessage {
  role: 'user' | 'assistant'
  content: string
}

// Reasoning models spend part of this budget on thinking before emitting text,
// so a small value leaves nothing for the visible answer.
const MAX_TOKENS = 8192

const FORMAT_RULE = '\n输出使用 Markdown；公式请用纯文本或代码块表达，不要使用 LaTeX 语法（如 \\( \\)、\\[ \\]、$）。'

// A full question bank dump is long, so imports get a larger budget.
const IMPORT_MAX_TOKENS = 16384

async function callAI(
  messages: AiMessage[],
  systemPrompt: string,
  maxTokens: number = MAX_TOKENS,
): Promise<string> {
  const cfg = getConfig()
  if (!cfg.apiKey) throw new Error('请先在设置中填写 API Key')

  return cfg.provider === 'anthropic'
    ? callAnthropic(cfg, messages, systemPrompt, maxTokens)
    : callOpenAI(cfg, messages, systemPrompt, maxTokens)
}

interface AnthropicContent {
  content?: { type: string; text?: string }[]
  stop_reason?: string
}

async function requestAnthropic(
  cfg: AiConfig,
  body: Record<string, unknown>,
): Promise<HttpResponse> {
  const url = buildUrl(cfg.baseUrl, '/v1/messages')
  return httpRequest({
    url,
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'x-api-key': cfg.apiKey,
      'anthropic-version': '2023-06-01',
      ...(isDesktop() ? {} : { 'anthropic-dangerous-direct-browser-access': 'true' }),
    },
    body: JSON.stringify(body),
  })
}

function anthropicText(res: HttpResponse): { text: string; stopReason?: string } {
  if (!res.ok) throw new Error(describeHttpError(res.status, res.text))
  const data = parseJson<AnthropicContent>(res.text)
  return {
    text: data.content?.find(b => b.type === 'text')?.text?.trim() ?? '',
    stopReason: data.stop_reason,
  }
}

async function callAnthropic(cfg: AiConfig, messages: AiMessage[], system: string, maxTokens: number): Promise<string> {
  const base = { model: cfg.model, system, messages }

  // 首选：关闭推理模型的思考，避免 thinking 吃掉输出额度。
  // 端点不支持该字段时会返回 400，自动去掉后重试。
  let res = await requestAnthropic(cfg, { ...base, max_tokens: maxTokens, thinking: { type: 'disabled' } })
  if (res.status === 400) {
    res = await requestAnthropic(cfg, { ...base, max_tokens: maxTokens })
  }

  let result = anthropicText(res)
  let text = result.text

  // 仍被 max_tokens 截断且无正文（思考过长的兜底）：用大额度 + 关思考重试一次。
  if (!text && result.stopReason === 'max_tokens') {
    res = await requestAnthropic(cfg, { ...base, max_tokens: IMPORT_MAX_TOKENS, thinking: { type: 'disabled' } })
    if (res.status === 400) {
      res = await requestAnthropic(cfg, { ...base, max_tokens: IMPORT_MAX_TOKENS })
    }
    result = anthropicText(res)
    text = result.text
  }

  if (!text) {
    throw new Error(
      result.stopReason === 'max_tokens'
        ? '模型输出仍被截断，没有生成正文。请换用非推理模型，或减少输入内容后重试。'
        : '接口返回了空内容，请重试或更换模型。',
    )
  }
  return text
}

interface OpenAIContent {
  choices?: { message?: { content?: string }; finish_reason?: string }[]
}

async function requestOpenAI(
  cfg: AiConfig,
  messages: AiMessage[],
  system: string,
  maxTokens: number,
): Promise<HttpResponse> {
  const url = buildUrl(cfg.baseUrl, '/v1/chat/completions')
  return httpRequest({
    url,
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${cfg.apiKey}`,
    },
    body: JSON.stringify({
      model: cfg.model,
      max_tokens: maxTokens,
      messages: [
        { role: 'system', content: system },
        ...messages,
      ],
    }),
  })
}

function openaiText(res: HttpResponse): { text: string; finishReason?: string } {
  if (!res.ok) throw new Error(describeHttpError(res.status, res.text))
  const data = parseJson<OpenAIContent>(res.text)
  return {
    text: data.choices?.[0]?.message?.content?.trim() ?? '',
    finishReason: data.choices?.[0]?.finish_reason,
  }
}

async function callOpenAI(cfg: AiConfig, messages: AiMessage[], system: string, maxTokens: number): Promise<string> {
  let result = openaiText(await requestOpenAI(cfg, messages, system, maxTokens))
  let text = result.text

  // 推理模型把额度耗尽在思考阶段、正文为空时，用大额度重试一次。
  if (!text && result.finishReason === 'length') {
    result = openaiText(await requestOpenAI(cfg, messages, system, IMPORT_MAX_TOKENS))
    text = result.text
  }

  if (!text) {
    throw new Error(
      result.finishReason === 'length'
        ? '模型输出仍被截断，没有生成正文。请换用非推理模型，或减少输入内容后重试。'
        : '接口返回了空内容，请重试或更换模型。',
    )
  }
  return text
}

// ── Public functions ──────────────────────────────────────────────────────────

export async function hintForProblem(
  problemTitle: string,
  problemDescription: string,
  language: string,
  userCode?: string,
): Promise<string> {
  const system = `你是一位耐心的算法教练。给出引导性提示，不要直接给出完整解法。用中文回答，简洁清晰。` + FORMAT_RULE
  const codeSection = userCode?.trim()
    ? `\n候选人当前代码：\n\`\`\`${language.toLowerCase()}\n${userCode}\n\`\`\``
    : ''
  const prompt = `题目：${problemTitle}\n描述：${problemDescription}${codeSection}\n\n请给出1-3条启发性提示，引导候选人自己找到解法，不要直接给出代码或完整算法步骤。`
  return callAI([{ role: 'user', content: prompt }], system)
}

export async function hintForBagu(question: string): Promise<string> {
  const system = `你是一位技术面试教练。给出引导性提示帮助候选人自己回忆答案，不要直接回答问题。用中文，简洁。` + FORMAT_RULE
  const prompt = `面试题：${question}\n\n请给出2-3个关键词或角度提示，帮助候选人理清思路，但不要直接给出答案内容。`
  return callAI([{ role: 'user', content: prompt }], system)
}

export async function hintForBrainTeaser(question: string): Promise<string> {
  const system = `你是一位逻辑思维教练。给出引导性提示，让候选人自己推导出答案，不要揭示答案。用中文，简洁。` + FORMAT_RULE
  const prompt = `智力题：${question}\n\n请给出1-2条引导性提示，指出解题关键切入点，不要说出答案。`
  return callAI([{ role: 'user', content: prompt }], system)
}

export async function judgeCode(
  problemTitle: string,
  problemDescription: string,
  userCode: string,
  language: string,
): Promise<string> {
  const system = `你是一位严谨、友善的算法面试官。用中文回答，格式清晰。` + FORMAT_RULE
  const prompt = `题目：${problemTitle}\n\n题目描述：\n${problemDescription}\n\n候选人提交的代码（${language}）：\n\`\`\`${language.toLowerCase()}\n${userCode}\n\`\`\`\n\n请从以下几个维度评判：\n1. **正确性**：逻辑是否正确，有无边界 bug\n2. **时间复杂度**：分析并说明是否最优\n3. **空间复杂度**：分析并说明是否最优\n4. **代码质量**：可读性、命名、风格\n5. **改进建议**：如有更优解法请简要说明\n\n最后给出总体评分（满分 10 分）和一句总结。`
  return callAI([{ role: 'user', content: prompt }], system)
}

export async function evaluateBagu(question: string, userAnswer: string): Promise<string> {
  const system = `你是一位经验丰富的技术面试官，专注于前端/全栈领域。用中文回答，格式清晰。` + FORMAT_RULE
  const prompt = `面试问题：${question}\n\n候选人的回答：\n${userAnswer}\n\n请评估这个回答：\n1. **覆盖度**：是否覆盖了核心知识点\n2. **准确性**：有无错误或误解\n3. **深度**：回答是否有足够深度\n4. **表达**：是否清晰有条理\n5. **补充**：指出遗漏的重要知识点\n\n给出总体评分（满分 10 分）和面试建议。`
  return callAI([{ role: 'user', content: prompt }], system)
}

export interface ParsedLibrary {
  leetcode: unknown[]
  llmcode: unknown[]
  bagu: unknown[]
  brainteaser: unknown[]
}

const FIELD_SPEC = `字段规范：

leetcode 与 llmcode 每题（同一结构）：
{"title":"英文标题","titleZh":"中文标题","difficulty":"Easy|Medium|Hard","tags":["标签"],"description":"完整描述","examples":[{"input":"...","output":"...","explanation":"可选"}],"hint":"一句话思路","solutions":{"语言名":"参考代码"}}

solutions 是"语言名 → 代码"的对象，语言名用 TypeScript / Python / Java / JavaScript / C++。leetcode 题给 TypeScript，llmcode 题用 Python。

bagu 每题：
{"category":"技术分类","question":"问题","answer":"参考答案（可含 Markdown）","keyPoints":["要点"],"difficulty":"junior|mid|senior"}

brainteaser 每题：
{"category":"分类","question":"题目","hint":"引导提示","answer":"完整解析","difficulty":"easy|medium|hard"}`

export const GENERATE_BATCH_SIZE = 8

export async function generateFromInstruction(
  instruction: string,
  existingTitles: string[] = [],
): Promise<ParsedLibrary> {
  const system = `你是一个题库生成助手，能根据用户的自然语言需求直接产出题目。只输出严格的 JSON 对象，不要任何解释、前言或 Markdown 代码块标记。${FORMAT_RULE}`

  const skipSection = existingTitles.length > 0
    ? `\n\n以下题目已经导入过，请跳过它们，不要重复生成：\n${existingTitles.slice(0, 120).map(t => `- ${t}`).join('\n')}`
    : ''

  const prompt = `用户需求：${instruction}

请依据你自身的知识生成对应题目，而不是要求用户提供文档。

规则：
1. 单次最多生成 ${GENERATE_BATCH_SIZE} 道题。如果需求涉及的题目更多，请优先给出最重要、最经典的题目，每道题都要信息完整。
2. 按题型分到 leetcode（经典算法）、llmcode（LLM 组件手撕实现）、bagu（技术八股问答）、brainteaser（智力题）四类。
3. 题目内容要真实准确、可直接用于面试复习，不要编造不存在的题号。

${FIELD_SPEC}

输出格式（四个键都必须存在，没有题目的类型输出空数组）：
{"leetcode":[...],"llmcode":[...],"bagu":[...],"brainteaser":[...]}${skipSection}`

  const raw = await callAI([{ role: 'user', content: prompt }], system, IMPORT_MAX_TOKENS)
  return extractParsedLibrary(raw)
}

export async function parseDocument(content: string): Promise<ParsedLibrary> {
  const system = `你是一个题库整理助手，能把混杂的面试资料按题型分类整理。只输出严格的 JSON 对象，不要任何解释、前言或 Markdown 代码块标记。${FORMAT_RULE}`

  const prompt = `请从下面的文档中提取全部题目，并自行判断每题属于哪一类：

- leetcode：算法编程题。特征是给出输入/输出要求、要求写代码解决问题、涉及数组/链表/树/图/动态规划等。
- llmcode：LLM 手撕实现题。特征是要求用代码实现大模型组件或训练算法，例如手写 Multi-Head Attention、LoRA、LayerNorm、KV Cache、PPO、KV-Cache 推理、位置编码等。
- bagu：技术知识问答题。特征是考察概念、原理、机制（如 Transformer、RAG、微调、网络协议等），通常有问有答，不要求写代码。
- brainteaser：智力题。特征是逻辑推理、数学谜语、概率悖论、估算题。

区分 leetcode 与 llmcode：涉及大模型/深度学习组件或训练算法实现的归 llmcode，其余经典算法数据结构题归 leetcode。

字段规范：

leetcode 与 llmcode 每题（同一结构）：
{"title":"英文标题","titleZh":"中文标题","difficulty":"Easy|Medium|Hard","tags":["标签"],"description":"完整描述","examples":[{"input":"...","output":"...","explanation":"可选"}],"hint":"一句话思路","solutions":{"语言名":"参考代码"}}

solutions 是"语言名 → 代码"的对象，语言名用 TypeScript / Python / Java / JavaScript / C++。leetcode 题请提供 TypeScript（如内容允许也给出 Python），llmcode 题用 Python。

bagu 每题：
{"category":"技术分类","question":"问题","answer":"参考答案（可含 Markdown）","keyPoints":["要点"],"difficulty":"junior|mid|senior"}

brainteaser 每题：
{"category":"分类","question":"题目","hint":"引导提示","answer":"完整解析","difficulty":"easy|medium|hard"}

输出格式（四个键都必须存在，没有题目的类型输出空数组）：
{"leetcode":[...],"llmcode":[...],"bagu":[...],"brainteaser":[...]}

文档内容：
"""
${content.slice(0, 40000)}
"""`

  const raw = await callAI([{ role: 'user', content: prompt }], system, IMPORT_MAX_TOKENS)
  return extractParsedLibrary(raw)
}

function extractParsedLibrary(raw: string): ParsedLibrary {
  const cleaned = raw.replace(/^```(?:json)?\s*/i, '').replace(/\s*```$/, '').trim()
  const start = cleaned.indexOf('{')
  const end = cleaned.lastIndexOf('}')
  if (start === -1 || end === -1 || end < start) {
    throw new Error('AI 未能返回可解析的题目结构，请确认文档内容或更换模型重试')
  }

  let parsed: unknown
  try {
    parsed = JSON.parse(cleaned.slice(start, end + 1))
  } catch {
    throw new Error(
      cleaned.endsWith('}')
        ? 'AI 返回的 JSON 格式有误，请重试或更换模型'
        : 'AI 输出被截断（内容过多）。请减少单次数量分批导入，或换用输出上限更高的模型',
    )
  }

  const obj = (parsed ?? {}) as Record<string, unknown>
  // Models sometimes return bare strings instead of objects; keep the title so
  // the item is still importable.
  const list = (v: unknown, isCode: boolean): unknown[] => {
    if (!Array.isArray(v)) return []
    return v
      .map(x => {
        if (typeof x === 'string') {
          const text = x.trim()
          if (!text) return null
          return isCode
            ? { title: text, titleZh: text, description: text }
            : { question: text }
        }
        return x && typeof x === 'object' ? x : null
      })
      .filter((x): x is object => x !== null)
  }

  const result: ParsedLibrary = {
    leetcode: list(obj.leetcode, true),
    llmcode: list(obj.llmcode, true),
    bagu: list(obj.bagu, false),
    brainteaser: list(obj.brainteaser, false),
  }

  const total = result.leetcode.length + result.llmcode.length
    + result.bagu.length + result.brainteaser.length
  if (total === 0) throw new Error('未能从文档中提取到任何题目')
  return result
}

export async function evaluateBrainTeaser(question: string, userAnswer: string): Promise<string> {
  const system = `你是一位考察逻辑思维的面试官。用中文回答，格式清晰。` + FORMAT_RULE
  const prompt = `智力题：${question}\n\n候选人的解题思路/答案：\n${userAnswer}\n\n请评估：\n1. **结论正确性**：答案是否正确\n2. **思路清晰度**：推理过程是否严密\n3. **方法亮点**：有哪些好的思维方式\n4. **改进点**：思路或表达上哪里可以更好\n5. **标准解法**：简要说明最优解题路径\n\n给出总体评分（满分 10 分）。`
  return callAI([{ role: 'user', content: prompt }], system)
}
