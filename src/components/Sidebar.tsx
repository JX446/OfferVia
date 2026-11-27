import type { Tab } from '../App'
import type { Theme } from '../theme'
import { problems } from '../data/leetcode'
import { baguQuestions } from '../data/bagu'
import { brainTeasers } from '../data/brainTeasers'
import './Sidebar.css'

interface NavItem {
  id: Tab
  label: string
  icon: JSX.Element
  children: { id: number; label: string; tag?: string; tone?: string }[]
}

const DIFF_TONE: Record<string, string> = {
  Easy: 'tone-easy',
  Medium: 'tone-medium',
  Hard: 'tone-hard',
  junior: 'tone-easy',
  mid: 'tone-medium',
  senior: 'tone-hard',
  easy: 'tone-easy',
  medium: 'tone-medium',
  hard: 'tone-hard',
}

const NAV: NavItem[] = [
  {
    id: 'leetcode',
    label: 'LeetCode',
    icon: (
      <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
        <polyline points="16 18 22 12 16 6"/><polyline points="8 6 2 12 8 18"/>
      </svg>
    ),
    children: problems.map(p => ({
      id: p.id,
      label: `#${p.id} ${p.titleZh}`,
      tone: DIFF_TONE[p.difficulty],
    })),
  },
  {
    id: 'bagu',
    label: 'LLM 八股',
    icon: (
      <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
        <path d="M12 20h9"/><path d="M16.5 3.5a2.121 2.121 0 0 1 3 3L7 19l-4 1 1-4L16.5 3.5z"/>
      </svg>
    ),
    children: baguQuestions.map(q => ({
      id: q.id,
      label: q.question.length > 22 ? `${q.question.slice(0, 22)}…` : q.question,
      tone: DIFF_TONE[q.difficulty],
    })),
  },
  {
    id: 'brainteaser',
    label: '智力题',
    icon: (
      <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
        <circle cx="12" cy="12" r="10"/><path d="M9.09 9a3 3 0 0 1 5.83 1c0 2-3 3-3 3"/><line x1="12" y1="17" x2="12.01" y2="17"/>
      </svg>
    ),
    children: brainTeasers.map(q => ({
      id: q.id,
      label: q.question.length > 22 ? `${q.question.slice(0, 22)}…` : q.question,
      tone: DIFF_TONE[q.difficulty],
    })),
  },
]

interface Props {
  activeTab: Tab
  selectedId: number
  theme: Theme
  onTabChange: (t: Tab) => void
  onSelect: (id: number) => void
  onToggleTheme: () => void
  onSettings: () => void
}

export default function Sidebar({
  activeTab,
  selectedId,
  theme,
  onTabChange,
  onSelect,
  onToggleTheme,
  onSettings,
}: Props) {
  return (
    <aside className="sidebar">
      <nav className="sidebar-nav">
        {NAV.map(item => {
          const expanded = activeTab === item.id
          return (
            <div key={item.id} className="nav-group">
              <button
                className={`nav-item ${expanded ? 'active' : ''}`}
                onClick={() => onTabChange(item.id)}
              >
                <span className="nav-icon">{item.icon}</span>
                <span className="nav-label">{item.label}</span>
                <span className={`nav-caret ${expanded ? 'open' : ''}`}>
                  <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                    <polyline points="9 18 15 12 9 6"/>
                  </svg>
                </span>
              </button>

              {expanded && (
                <div className="nav-children">
                  {item.children.map(child => (
                    <button
                      key={child.id}
                      className={`nav-child ${selectedId === child.id ? 'active' : ''}`}
                      onClick={() => onSelect(child.id)}
                      title={child.label}
                    >
                      <span className={`child-dot ${child.tone ?? ''}`} />
                      <span className="child-label">{child.label}</span>
                    </button>
                  ))}
                </div>
              )}
            </div>
          )
        })}
      </nav>

      <div className="sidebar-footer">
        <button className="settings-btn" onClick={onToggleTheme}>
          {theme === 'dark' ? (
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <circle cx="12" cy="12" r="4"/>
              <path d="M12 2v2M12 20v2M4.93 4.93l1.41 1.41M17.66 17.66l1.41 1.41M2 12h2M20 12h2M6.34 17.66l-1.41 1.41M19.07 4.93l-1.41 1.41"/>
            </svg>
          ) : (
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z"/>
            </svg>
          )}
          {theme === 'dark' ? '浅色模式' : '深色模式'}
        </button>
        <button className="settings-btn" onClick={onSettings}>
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
            <circle cx="12" cy="12" r="3"/>
            <path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 0 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 0 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 0 1-2.83-2.83l.06-.06A1.65 1.65 0 0 0 4.68 15a1.65 1.65 0 0 0-1.51-1H3a2 2 0 0 1 0-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 0 1 2.83-2.83l.06.06A1.65 1.65 0 0 0 9 4.68a1.65 1.65 0 0 0 1-1.51V3a2 2 0 0 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 0 1 2.83 2.83l-.06.06A1.65 1.65 0 0 0 19.4 9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 0 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z"/>
          </svg>
          API 设置
        </button>
      </div>
    </aside>
  )
}
