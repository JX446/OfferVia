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

  function listOf(t: 'leetcode' | 'llmcode'): typeof library.leetcode
  function listOf(t: 'bagu'): typeof library.bagu
  function listOf(t: 'brainteaser'): typeof library.brainteaser
  function listOf(t: Tab) {
    return t === 'leetcode'
      ? library.leetcode
      : t === 'llmcode'
        ? library.llmcode
        : t === 'bagu'
          ? library.bagu
          : library.brainteaser
  }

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
        selectedId={selected[tab]}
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
            problem={listOf('leetcode').find(p => p.id === selected.leetcode) ?? library.leetcode[0]}
            theme={theme}
            tab="leetcode"
          />
        )}
        {tab === 'llmcode' && (
          <LeetCodeView
            problem={listOf('llmcode').find(p => p.id === selected.llmcode) ?? library.llmcode[0]}
            theme={theme}
            tab="llmcode"
            defaultLang="Python"
          />
        )}
        {tab === 'bagu' && <BaguView questionId={selected.bagu} library={library} />}
        {tab === 'brainteaser' && <BrainTeaserView teaserId={selected.brainteaser} library={library} />}
      </main>
      {showSettings && (
        <SettingsModal
          onClose={() => {
            setShowSettings(false)
            const cfg = getConfig()
            setAiModel(cfg.apiKey ? cfg.model : '')
          }}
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
