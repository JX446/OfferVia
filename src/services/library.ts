import type { Tab } from '../App'
import { problems } from '../data/leetcode'
 import { llmCodeProblems } from '../data/llmCode'
import type { LeetCodeProblem } from '../data/leetcode'
import { baguQuestions } from '../data/bagu'
import type { BaguQuestion } from '../data/bagu'
import { brainTeasers } from '../data/brainTeasers'
import type { BrainTeaser } from '../data/brainTeasers'

const STORAGE_KEY = 'offervia_custom_library'
const CUSTOM_ID_START = 10000

interface CustomStore {
  leetcode: LeetCodeProblem[]
  llmcode: LeetCodeProblem[]
  bagu: BaguQuestion[]
  brainteaser: BrainTeaser[]
}

export interface Library {
  leetcode: LeetCodeProblem[]
  llmcode: LeetCodeProblem[]
  bagu: BaguQuestion[]
  brainteaser: BrainTeaser[]
}

const EMPTY: CustomStore = { leetcode: [], llmcode: [], bagu: [], brainteaser: [] }

const listeners = new Set<() => void>()
let snapshot: Library | null = null

function withId<T>(raw: unknown, normalized: Omit<T, 'id'>, fallbackId: number): T {
  const id = (raw as { id?: unknown })?.id
  return { ...normalized, id: typeof id === 'number' ? id : fallbackId } as T
}

// Re-normalize on read so older or hand-edited entries can never break rendering.
function readCustom(): CustomStore {
  try {
    const raw = localStorage.getItem(STORAGE_KEY)
    if (!raw) return { ...EMPTY }
    const parsed = JSON.parse(raw) as Partial<Record<keyof CustomStore, unknown>>
    const grab = (v: unknown): unknown[] =>
      Array.isArray(v) ? v.filter(x => x && typeof x === 'object') : []

    return {
      leetcode: grab(parsed.leetcode).map((x, i) =>
        withId<LeetCodeProblem>(x, normalizeLeetCode(x), CUSTOM_ID_START + i)),
      llmcode: grab(parsed.llmcode).map((x, i) =>
        withId<LeetCodeProblem>(x, normalizeLeetCode(x), CUSTOM_ID_START + i)),
      bagu: grab(parsed.bagu).map((x, i) =>
        withId<BaguQuestion>(x, normalizeBagu(x), CUSTOM_ID_START + i)),
      brainteaser: grab(parsed.brainteaser).map((x, i) =>
        withId<BrainTeaser>(x, normalizeBrainTeaser(x), CUSTOM_ID_START + i)),
    }
  } catch {
    return { ...EMPTY }
  }
}

function writeCustom(store: CustomStore) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(store))
  } catch {}
  snapshot = null
  listeners.forEach(fn => fn())
}

export function isCustomId(id: number): boolean {
  return id >= CUSTOM_ID_START
}

export function subscribeLibrary(fn: () => void): () => void {
  listeners.add(fn)
  return () => listeners.delete(fn)
}

export function getLibrarySnapshot(): Library {
  if (snapshot) return snapshot
  const custom = readCustom()
  snapshot = {
    leetcode: [...problems, ...custom.leetcode],
    llmcode: [...llmCodeProblems, ...custom.llmcode],
    bagu: [...baguQuestions, ...custom.bagu],
    brainteaser: [...brainTeasers, ...custom.brainteaser],
  }
  return snapshot
}

function nextId(existing: number[]): number {
  const max = existing.reduce((m, id) => (id > m ? id : m), CUSTOM_ID_START - 1)
  return max + 1
}

const str = (v: unknown, fallback = ''): string =>
  typeof v === 'string' ? v : v == null ? fallback : String(v)

const strList = (v: unknown): string[] =>
  Array.isArray(v) ? v.map(x => str(x)).filter(Boolean) : []

function normalizeLeetCode(raw: unknown): Omit<LeetCodeProblem, 'id'> {
  const o = (raw ?? {}) as Record<string, unknown>
  const difficulty = ['Easy', 'Medium', 'Hard'].includes(str(o.difficulty))
    ? (o.difficulty as LeetCodeProblem['difficulty'])
    : 'Medium'
  const examples = Array.isArray(o.examples)
    ? o.examples.map(ex => {
        const e = (ex ?? {}) as Record<string, unknown>
        return {
          input: str(e.input),
          output: str(e.output),
          ...(e.explanation ? { explanation: str(e.explanation) } : {}),
        }
      })
    : []
  const solutions: Record<string, string> = {}
  if (o.solutions && typeof o.solutions === 'object' && !Array.isArray(o.solutions)) {
    for (const [key, value] of Object.entries(o.solutions as Record<string, unknown>)) {
      if (typeof value === 'string' && value.trim()) solutions[key.trim()] = value
    }
  }
  // Older entries and some model responses use a single `solution` string.
  if (Object.keys(solutions).length === 0 && typeof o.solution === 'string' && o.solution.trim()) {
    solutions.TypeScript = o.solution
  }

  const title = str(o.title, str(o.titleZh, '未命名'))
  return {
    title,
    titleZh: str(o.titleZh, title),
    difficulty,
    tags: strList(o.tags),
    description: str(o.description),
    examples,
    hint: str(o.hint),
    solutions,
  }
}

function normalizeBagu(raw: unknown): Omit<BaguQuestion, 'id'> {
  const o = (raw ?? {}) as Record<string, unknown>
  const difficulty = ['junior', 'mid', 'senior'].includes(str(o.difficulty))
    ? (o.difficulty as BaguQuestion['difficulty'])
    : 'mid'
  return {
    category: str(o.category, '自定义'),
    question: str(o.question, '未命名题目'),
    answer: str(o.answer),
    keyPoints: strList(o.keyPoints),
    difficulty,
  }
}

function normalizeBrainTeaser(raw: unknown): Omit<BrainTeaser, 'id'> {
  const o = (raw ?? {}) as Record<string, unknown>
  const difficulty = ['easy', 'medium', 'hard'].includes(str(o.difficulty))
    ? (o.difficulty as BrainTeaser['difficulty'])
    : 'medium'
  return {
    category: str(o.category, '自定义'),
    question: str(o.question, '未命名题目'),
    hint: str(o.hint),
    answer: str(o.answer),
    difficulty,
  }
}

export function importLeetCode(items: unknown[]): number {
  const custom = readCustom()
  const base = nextId(getLibrarySnapshot().leetcode.map(p => p.id))
  const added: LeetCodeProblem[] = items.map((item, i) => ({
    ...normalizeLeetCode(item),
    id: base + i,
  }))
  writeCustom({ ...custom, leetcode: [...custom.leetcode, ...added] })
  return added.length
}

export function importBagu(items: unknown[]): number {
  const custom = readCustom()
  const base = nextId(getLibrarySnapshot().bagu.map(q => q.id))
  const added: BaguQuestion[] = items.map((item, i) => ({
    ...normalizeBagu(item),
    id: base + i,
  }))
  writeCustom({ ...custom, bagu: [...custom.bagu, ...added] })
  return added.length
}

export function importBrainTeasers(items: unknown[]): number {
  const custom = readCustom()
  const base = nextId(getLibrarySnapshot().brainteaser.map(q => q.id))
  const added: BrainTeaser[] = items.map((item, i) => ({
    ...normalizeBrainTeaser(item),
    id: base + i,
  }))
  writeCustom({ ...custom, brainteaser: [...custom.brainteaser, ...added] })
  return added.length
}

export function importLlmCode(items: unknown[]): number {
  const custom = readCustom()
  const base = nextId(getLibrarySnapshot().llmcode.map(q => q.id))
  const added: LeetCodeProblem[] = items.map((item, i) => ({
    ...normalizeLeetCode(item),
    id: base + i,
  }))
  writeCustom({ ...custom, llmcode: [...custom.llmcode, ...added] })
  return added.length
}

export function importItems(tab: Tab, items: unknown[]): number {
  if (tab === 'leetcode') return importLeetCode(items)
  if (tab === 'llmcode') return importLlmCode(items)
  if (tab === 'bagu') return importBagu(items)
  return importBrainTeasers(items)
}

export function removeCustomItem(tab: Tab, id: number) {
  const custom = readCustom()
  const key = tab === 'brainteaser' ? 'brainteaser' : tab
  const list = custom[key] as { id: number }[]
  writeCustom({ ...custom, [key]: list.filter(item => item.id !== id) })
}

export function clearCustomLibrary() {
  writeCustom({ ...EMPTY })
}
