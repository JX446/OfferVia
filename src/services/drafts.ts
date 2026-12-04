const PREFIX = 'offervia_draft:'
const sessionDrafts = new Map<string, string | null>()

export function readDraft(key: string): string | null {
  if (sessionDrafts.has(key)) return sessionDrafts.get(key) ?? null

  try {
    return localStorage.getItem(PREFIX + key)
  } catch {
    return null
  }
}

export function writeDraft(key: string, value: string | null) {
  sessionDrafts.set(key, value)

  try {
    if (value === null) localStorage.removeItem(PREFIX + key)
    else localStorage.setItem(PREFIX + key, value)
  } catch {
    // Keep the draft available while the app is open.
  }
}

export function removeQuestionDrafts(questionKey: string) {
  const belongsToQuestion = (key: string) => key === questionKey || key.startsWith(questionKey + ':')
  const keys = new Set([...sessionDrafts.keys()].filter(belongsToQuestion))

  try {
    for (let index = 0; index < localStorage.length; index++) {
      const storedKey = localStorage.key(index)
      if (!storedKey?.startsWith(PREFIX)) continue
      const key = storedKey.slice(PREFIX.length)
      if (belongsToQuestion(key)) keys.add(key)
    }
  } catch {
    // The in-memory drafts can still be removed.
  }

  keys.forEach(key => writeDraft(key, null))
}
