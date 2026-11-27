import type { Tab } from '../App'

export type ProgressStatus = 'practiced' | 'passed'

const STORAGE_KEY = 'offervia_progress'

type Store = Record<string, ProgressStatus>

const listeners = new Set<() => void>()
let cache: Store | null = null

function key(tab: Tab, id: number): string {
  return `${tab}:${id}`
}

function read(): Store {
  if (cache) return cache
  try {
    const raw = localStorage.getItem(STORAGE_KEY)
    cache = raw ? (JSON.parse(raw) as Store) : {}
  } catch {
    cache = {}
  }
  return cache
}

function commit(next: Store) {
  cache = next
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(next))
  } catch {}
  listeners.forEach(fn => fn())
}

export function subscribeProgress(fn: () => void): () => void {
  listeners.add(fn)
  return () => listeners.delete(fn)
}

export function getProgressSnapshot(): Store {
  return read()
}

export function getStatus(tab: Tab, id: number): ProgressStatus | null {
  return read()[key(tab, id)] ?? null
}

export function setStatus(tab: Tab, id: number, status: ProgressStatus | null) {
  const next = { ...read() }
  if (status) next[key(tab, id)] = status
  else delete next[key(tab, id)]
  commit(next)
}

export function togglePassed(tab: Tab, id: number) {
  setStatus(tab, id, getStatus(tab, id) === 'passed' ? null : 'passed')
}

export function markPracticed(tab: Tab, id: number) {
  if (getStatus(tab, id) === 'passed') return
  setStatus(tab, id, 'practiced')
}

export function countPassed(tab: Tab, ids: number[]): number {
  const store = read()
  return ids.filter(id => store[key(tab, id)] === 'passed').length
}
