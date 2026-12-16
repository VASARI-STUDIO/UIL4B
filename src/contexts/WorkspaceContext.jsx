import { createContext, useContext, useState, useCallback, useEffect } from 'react'
import { useLocation } from 'react-router-dom'
import { TOOLS } from '../data/tools'
import { onAccountApplied } from '../utils/accountEvents'

// Custom drag MIME type for dragging a tool from the sidebar onto the dashboard.
export const TOOL_DRAG_TYPE = 'application/x-vs-tool'

const RECENT_KEY = 'vs-recent-tools'
const PINNED_KEY = 'vs-pinned-tools'
const MAX_RECENT = 6
const WorkspaceContext = createContext()

function loadList(key, fallback = []) {
  try {
    const raw = localStorage.getItem(key)
    const list = raw ? JSON.parse(raw) : fallback
    return Array.isArray(list) ? list.filter(id => TOOLS.some(tool => tool.id === id)) : fallback
  } catch {
    return fallback
  }
}

// What is stored under a key, as written, so a write keeps ids the shown list leaves out.
// A key nobody has written reads as empty: nothing is pinned until the person pins
// something, and nothing is written on their behalf.
function rawList(key) {
  try {
    const list = JSON.parse(localStorage.getItem(key))
    return Array.isArray(list) ? list : []
  } catch {
    return []
  }
}

function saveList(key, list) {
  try {
    localStorage.setItem(key, JSON.stringify(list))
  } catch {
    /* ignore quota */
  }
}

export function WorkspaceProvider({ children }) {
  const [recent, setRecent] = useState(() => loadList(RECENT_KEY))
  const [pinned, setPinned] = useState(() => loadList(PINNED_KEY))
  const location = useLocation()

  // Pinned and recent tools follow the account.
  useEffect(() => onAccountApplied([RECENT_KEY, PINNED_KEY], () => {
    setRecent(loadList(RECENT_KEY))
    setPinned(loadList(PINNED_KEY))
  }), [])

  const trackVisit = useCallback((toolId) => {
    setRecent(prev => {
      const next = [toolId, ...prev.filter(id => id !== toolId)].slice(0, MAX_RECENT)
      saveList(RECENT_KEY, next)
      return next
    })
  }, [])

  // Pin writes start from the stored list, not the shown one, so an id the list
  // leaves out is kept. `change` returns the new list, or null for no change.
  const commitPins = useCallback((change) => {
    const next = change(rawList(PINNED_KEY))
    if (!next) return
    saveList(PINNED_KEY, next)
    setPinned(next.filter(id => TOOLS.some(tool => tool.id === id)))
  }, [])

  const togglePinned = useCallback((toolId) => {
    commitPins(prev => (prev.includes(toolId) ? prev.filter(id => id !== toolId) : [...prev, toolId]))
  }, [commitPins])

  // Add to pinned without toggling off — used by drag-to-dashboard.
  // Optionally insert at a specific index, otherwise append.
  const addPinned = useCallback((toolId, atIndex = null) => {
    commitPins(prev => {
      if (prev.includes(toolId)) return null
      const next = [...prev]
      if (atIndex == null || atIndex >= next.length) next.push(toolId)
      else next.splice(Math.max(0, atIndex), 0, toolId)
      return next
    })
  }, [commitPins])

  const reorderPinned = useCallback((fromIdx, toIdx) => {
    commitPins(prev => {
      if (fromIdx === toIdx) return null
      if (fromIdx < 0 || fromIdx >= prev.length || toIdx < 0 || toIdx >= prev.length) return null
      const next = [...prev]
      const [moved] = next.splice(fromIdx, 1)
      next.splice(toIdx, 0, moved)
      return next
    })
  }, [commitPins])

  // Auto-track tool visits by route — bridge router state to localStorage
  useEffect(() => {
    const tool = TOOLS.find(t => t.path === location.pathname)
    // eslint-disable-next-line react-hooks/set-state-in-effect
    if (tool) trackVisit(tool.id)
  }, [location.pathname, trackVisit])

  const value = { recent, pinned, trackVisit, togglePinned, addPinned, reorderPinned }

  return (
    <WorkspaceContext.Provider value={value}>
      {children}
    </WorkspaceContext.Provider>
  )
}

export const useWorkspace = () => useContext(WorkspaceContext)
