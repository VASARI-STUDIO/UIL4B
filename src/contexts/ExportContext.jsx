import { createContext, useContext, useState, useCallback, useRef } from 'react'

const ExportContext = createContext()

export function ExportProvider({ children }) {
  // exportActions: per-page exporter registered by the current tool
  //   { downloadHTML, downloadCSS, copyCSS, label }
  const [exportActions, setExportActions] = useState(null)

  // A tool that holds its own copy of the palette takes a change made outside it, so it can't write the old colour back.
  const takerRef = useRef(null)
  const registerPaletteTaker = useCallback((take) => {
    takerRef.current = take
    return () => { if (takerRef.current === take) takerRef.current = null }
  }, [])
  const takePalette = useCallback((palette) => { takerRef.current?.(palette) }, [])

  const registerExport = useCallback((actions) => {
    setExportActions(actions)
  }, [])

  const clearExport = useCallback(() => {
    setExportActions(null)
  }, [])

  return (
    <ExportContext.Provider value={{ exportActions, registerExport, clearExport, registerPaletteTaker, takePalette }}>
      {children}
    </ExportContext.Provider>
  )
}

export const useExport = () => useContext(ExportContext)
