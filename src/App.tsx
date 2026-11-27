import { useState, useEffect } from 'react'
import Sidebar from './components/Sidebar'
import LeetCodeView from './components/LeetCodeView'
import BaguView from './components/BaguView'
import BrainTeaserView from './components/BrainTeaserView'
import SettingsModal from './components/SettingsModal'
import { problems } from './data/leetcode'
import { baguQuestions } from './data/bagu'
import { brainTeasers } from './data/brainTeasers'
import { getInitialTheme, applyTheme } from './theme'
import type { Theme } from './theme'
import './App.css'

export type Tab = 'leetcode' | 'bagu' | 'brainteaser'

const INITIAL_SELECTION: Record<Tab, number> = {
  leetcode: problems[0].id,
  bagu: baguQuestions[0].id,
  brainteaser: brainTeasers[0].id,
}

export default function App() {
  const [tab, setTab] = useState<Tab>('leetcode')
  const [selected, setSelected] = useState(INITIAL_SELECTION)
  const [showSettings, setShowSettings] = useState(false)
  const [theme, setTheme] = useState<Theme>(getInitialTheme)

  useEffect(() => {
    applyTheme(theme)
  }, [theme])

  return (
    <div className="app-layout">
      <Sidebar
        activeTab={tab}
        selectedId={selected[tab]}
        theme={theme}
        onTabChange={setTab}
        onSelect={id => setSelected(prev => ({ ...prev, [tab]: id }))}
        onToggleTheme={() => setTheme(t => (t === 'dark' ? 'light' : 'dark'))}
        onSettings={() => setShowSettings(true)}
      />
      <main className="app-main">
        {tab === 'leetcode' && <LeetCodeView problemId={selected.leetcode} theme={theme} />}
        {tab === 'bagu' && <BaguView questionId={selected.bagu} />}
        {tab === 'brainteaser' && <BrainTeaserView teaserId={selected.brainteaser} />}
      </main>
      {showSettings && <SettingsModal onClose={() => setShowSettings(false)} />}
    </div>
  )
}
