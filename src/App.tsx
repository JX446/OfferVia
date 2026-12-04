import { useState, useEffect, useSyncExternalStore } from 'react'
import Sidebar from './components/Sidebar'
import LeetCodeView from './components/LeetCodeView'
import BaguView from './components/BaguView'
import BrainTeaserView from './components/BrainTeaserView'
import SettingsModal from './components/SettingsModal'
import ImportModal from './components/ImportModal'
import { subscribeLibrary, getLibrarySnapshot, isCustomId } from './services/library'
import { subscribeProgress, getProgressSnapshot } from './services/progress'
import { getConfig } from './services/config'
import { getInitialTheme, applyTheme } from './theme'
import type { Theme } from './theme'
import './App.css'

export type Tab = 'leetcode' | 'llmcode' | 'bagu' | 'brainteaser'

export default function App() {
  const library = useSyncExternalStore(subscribeLibrary, getLibrarySnapshot)
  const progress = useSyncExternalStore(subscribeProgress, getProgressSnapshot)

  const [tab, setTab] = useState<Tab>('leetcode')
  const [expandedTab, setExpandedTab] = useState<Tab | null>('leetcode')
  const [selected, setSelected] = useState<Record<Tab, number>>({
    leetcode: library.leetcode[0].id,
    llmcode: library.llmcode[0].id,
    bagu: library.bagu[0].id,
    brainteaser: library.brainteaser[0].id,
  })
  const [showSettings, setShowSettings] = useState(false)
  const [showImport, setShowImport] = useState(false)
  const [theme, setTheme] = useState<Theme>(getInitialTheme)
  const [aiModel, setAiModel] = useState(() => {
    const cfg = getConfig()
    return cfg.apiKey ? cfg.model : ''
  })

  useEffect(() => {
    applyTheme(theme)
  }, [theme])

  const leetcode = library.leetcode.find(p => p.id === selected.leetcode) ?? library.leetcode[0]
  const llmcode = library.llmcode.find(p => p.id === selected.llmcode) ?? library.llmcode[0]
  const bagu = library.bagu.find(q => q.id === selected.bagu) ?? library.bagu[0]
  const brainteaser = library.brainteaser.find(q => q.id === selected.brainteaser) ?? library.brainteaser[0]

  function handleTabHeaderClick(t: Tab) {
    const willCollapse = expandedTab === t
    setExpandedTab(willCollapse ? null : t)
    if (!willCollapse) setTab(t)
  }

  function handleImported(counts: Record<Tab, number>) {
    const order: Tab[] = ['leetcode', 'llmcode', 'bagu', 'brainteaser']
    const target = order.find(t => counts[t] > 0)
    if (!target) return

    setTab(target)
    setExpandedTab(target)
    const list = library[target] as { id: number }[]
    const firstNew = list.filter(item => isCustomId(item.id)).slice(-counts[target])[0]
    if (firstNew) setSelected(prev => ({ ...prev, [target]: firstNew.id }))
  }

  return (
    <div className="app-layout">
      <Sidebar
        library={library}
        progress={progress}
        activeTab={tab}
        expandedTab={expandedTab}
        selectedId={{ leetcode, llmcode, bagu, brainteaser }[tab].id}
        theme={theme}
        aiModel={aiModel}
        onToggleExpand={handleTabHeaderClick}
        onSelect={id => setSelected(prev => ({ ...prev, [tab]: id }))}
        onToggleTheme={() => setTheme(t => (t === 'dark' ? 'light' : 'dark'))}
        onSettings={() => setShowSettings(true)}
        onImport={() => setShowImport(true)}
      />
      <main className="app-main">
        {tab === 'leetcode' && (
          <LeetCodeView
            key={`leetcode:${leetcode.id}`}
            problem={leetcode}
            theme={theme}
            tab="leetcode"
          />
        )}
        {tab === 'llmcode' && (
          <LeetCodeView
            key={`llmcode:${llmcode.id}`}
            problem={llmcode}
            theme={theme}
            tab="llmcode"
            defaultLang="Python"
          />
        )}
        {tab === 'bagu' && <BaguView key={bagu.id} question={bagu} />}
        {tab === 'brainteaser' && <BrainTeaserView key={brainteaser.id} teaser={brainteaser} />}
      </main>
      {showSettings && (
        <SettingsModal
          onClose={() => setShowSettings(false)}
          onSaved={setAiModel}
        />
      )}
      {showImport && (
        <ImportModal
          onClose={() => setShowImport(false)}
          onImported={handleImported}
        />
      )}
    </div>
  )
}
