import { removeQuestionDrafts } from './drafts'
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
  } catch {
    return false
  }
  snapshot = null
  listeners.forEach(fn => fn())
  return true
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
    hint: str(o.hint).trim() || undefined,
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
  const list = custom[tab] as { id: number }[]
  if (!list.some(item => item.id === id)) return
  if (writeCustom({ ...custom, [tab]: list.filter(item => item.id !== id) })) {
    removeQuestionDrafts(`${tab}:${id}`)
  }
}

export function clearCustomLibrary() {
  const custom = readCustom()
  if (!writeCustom({ ...EMPTY })) return
  for (const tab of Object.keys(custom) as Tab[]) {
    for (const item of custom[tab]) removeQuestionDrafts(`${tab}:${item.id}`)
  }
}

export interface LibraryBackup {
  app: 'OfferVia'
  version: 1
  exportedAt: string
  library: CustomStore
}

export function buildBackup(): string {
  const payload: LibraryBackup = {
    app: 'OfferVia',
    version: 1,
    exportedAt: new Date().toISOString(),
    library: readCustom(),
  }
  return JSON.stringify(payload, null, 2)
}

function backupName(tab: Tab, item: Record<string, unknown>): string {
  const raw = tab === 'leetcode' || tab === 'llmcode' ? (item.titleZh ?? item.title) : item.question
  return typeof raw === 'string' ? raw.trim().toLowerCase().replace(/\s+/g, '') : ''
}

export interface ImportBackupResult {
  added: number
  skipped: number
}

/** Accepts either a full backup envelope or a bare custom-library object. */
export function importBackup(json: string): ImportBackupResult {
  let parsed: unknown
  try {
    parsed = JSON.parse(json)
  } catch {
    throw new Error('文件不是合法的 JSON')
  }

  const obj = (parsed ?? {}) as Record<string, unknown>
  const source = (obj.library ?? obj) as Partial<Record<keyof CustomStore, unknown>>
  if (!source || typeof source !== 'object') {
    throw new Error('文件内容不是题库备份格式')
  }

  const toList = (v: unknown): unknown[] =>
    Array.isArray(v) ? v.filter(x => x && typeof x === 'object') : []

  const incoming = {
    leetcode: toList(source.leetcode),
    llmcode: toList(source.llmcode),
    bagu: toList(source.bagu),
    brainteaser: toList(source.brainteaser),
  }

  const totalIncoming = incoming.leetcode.length + incoming.llmcode.length
    + incoming.bagu.length + incoming.brainteaser.length
  if (totalIncoming === 0) throw new Error('备份文件里没有任何题目')

  const custom = readCustom()
  const existing = {
    leetcode: new Set(custom.leetcode.map(p => backupName('leetcode', p as unknown as Record<string, unknown>))),
    llmcode: new Set(custom.llmcode.map(p => backupName('llmcode', p as unknown as Record<string, unknown>))),
    bagu: new Set(custom.bagu.map(q => backupName('bagu', q as unknown as Record<string, unknown>))),
    brainteaser: new Set(custom.brainteaser.map(q => backupName('brainteaser', q as unknown as Record<string, unknown>))),
  }

  let added = 0
  let skipped = 0

  const merge = <T extends { id: number }>(
    tab: Tab,
    items: unknown[],
    current: T[],
    normalize: (raw: unknown) => Omit<T, 'id'>,
  ): T[] => {
    const out = [...current]
    let next = nextId(out.map(x => x.id))
    for (const raw of items) {
      const name = backupName(tab, raw as Record<string, unknown>)
      if (name && existing[tab].has(name)) { skipped++; continue }
      out.push({ ...normalize(raw), id: next++ } as T)
      if (name) existing[tab].add(name)
      added++
    }
    return out
  }

  const nextStore: CustomStore = {
    leetcode: merge<LeetCodeProblem>('leetcode', incoming.leetcode, custom.leetcode, normalizeLeetCode),
    llmcode: merge<LeetCodeProblem>('llmcode', incoming.llmcode, custom.llmcode, normalizeLeetCode),
    bagu: merge<BaguQuestion>('bagu', incoming.bagu, custom.bagu, normalizeBagu),
    brainteaser: merge<BrainTeaser>('brainteaser', incoming.brainteaser, custom.brainteaser, normalizeBrainTeaser),
  }

  writeCustom(nextStore)
  return { added, skipped }
}
