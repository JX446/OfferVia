import { useState, useEffect, useSyncExternalStore } from 'react'
import Sidebar from './components/Sidebar'
import LeetCodeView from './components/LeetCodeView'
import BaguView from './components/BaguView'
import BrainTeaserView from './components/BrainTeaserView'
import SettingsModal from './components/SettingsModal'
import ImportModal from './components/ImportModal'
import { subscribeLibrary, getLibrarySnapshot, isCustomId } from './services/library'
import { subscribeProgress, getProgressSnapshot } from './services/progress'
import { getInitialTheme, applyTheme } from './theme'
import type { Theme } from './theme'
import './App.css'

export type Tab = 'leetcode' | 'bagu' | 'brainteaser'

export default function App() {
  const library = useSyncExternalStore(subscribeLibrary, getLibrarySnapshot)
  const progress = useSyncExternalStore(subscribeProgress, getProgressSnapshot)

  const [tab, setTab] = useState<Tab>('leetcode')
  const [selected, setSelected] = useState<Record<Tab, number>>({
    leetcode: library.leetcode[0].id,
    bagu: library.bagu[0].id,
    brainteaser: library.brainteaser[0].id,
  })
  const [showSettings, setShowSettings] = useState(false)
  const [showImport, setShowImport] = useState(false)
  const [theme, setTheme] = useState<Theme>(getInitialTheme)

  useEffect(() => {
    applyTheme(theme)
  }, [theme])

  function handleImported(counts: Record<Tab, number>) {
    const order: Tab[] = ['leetcode', 'bagu', 'brainteaser']
    const target = order.find(t => counts[t] > 0)
    if (!target) return

    setTab(target)
    const list = target === 'leetcode'
      ? library.leetcode
      : target === 'bagu'
        ? library.bagu
        : library.brainteaser
    const firstNew = list.filter(item => isCustomId(item.id)).slice(-counts[target])[0]
    if (firstNew) setSelected(prev => ({ ...prev, [target]: firstNew.id }))
  }

  return (
    <div className="app-layout">
      <Sidebar
        library={library}
        progress={progress}
        activeTab={tab}
        selectedId={selected[tab]}
        theme={theme}
        onTabChange={setTab}
        onSelect={id => setSelected(prev => ({ ...prev, [tab]: id }))}
        onToggleTheme={() => setTheme(t => (t === 'dark' ? 'light' : 'dark'))}
        onSettings={() => setShowSettings(true)}
        onImport={() => setShowImport(true)}
      />
      <main className="app-main">
        {tab === 'leetcode' && (
          <LeetCodeView problemId={selected.leetcode} theme={theme} library={library} />
        )}
        {tab === 'bagu' && <BaguView questionId={selected.bagu} library={library} />}
        {tab === 'brainteaser' && <BrainTeaserView teaserId={selected.brainteaser} library={library} />}
      </main>
      {showSettings && <SettingsModal onClose={() => setShowSettings(false)} />}
      {showImport && (
        <ImportModal
          onClose={() => setShowImport(false)}
          onImported={handleImported}
        />
      )}
    </div>
  )
}
