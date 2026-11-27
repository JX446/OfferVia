import { useState } from 'react'
import Sidebar from './components/Sidebar'
import LeetCodeView from './components/LeetCodeView'
import BaguView from './components/BaguView'
import BrainTeaserView from './components/BrainTeaserView'
import SettingsModal from './components/SettingsModal'
import './App.css'

export type Tab = 'leetcode' | 'bagu' | 'brainteaser'

export default function App() {
  const [tab, setTab] = useState<Tab>('leetcode')
  const [showSettings, setShowSettings] = useState(false)

  return (
    <div className="app-layout">
      <Sidebar activeTab={tab} onTabChange={setTab} onSettings={() => setShowSettings(true)} />
      <main className="app-main">
        {tab === 'leetcode' && <LeetCodeView />}
        {tab === 'bagu' && <BaguView />}
        {tab === 'brainteaser' && <BrainTeaserView />}
      </main>
      {showSettings && <SettingsModal onClose={() => setShowSettings(false)} />}
    </div>
  )
}
