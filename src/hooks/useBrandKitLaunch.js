import { useNavigate } from 'react-router-dom'
import { useProject } from '../contexts/ProjectContext'
import { BRAND_KIT_STEPS, guideEntry, isGuideActive, startGuide } from '../utils/brandKitGuide'
import { chooserDecision, workingStatus } from '../utils/brandKitChooser'
import { SESSION_DONE, SESSION_ON, markSession, readEditedAt, readSession } from '../utils/kitSession'
import { hasPendingSave } from '../utils/pendingSave'
import { getRecentIcons } from '../utils/recentIcons'

// THE FRONT DOOR of the guided brand kit, shared by the header menu and the phone's /tools row: a fresh
// start opens step one, a running flow RESUMES at its first unfinished step. Call the returned function
// from a plain <button> click, because staging state from a <Link onClick> arms the flow on a modified
// click that never navigates (utils/handoffSlot.js). `beforeLaunch` runs first (the caller closes its menu).
export function useBrandKitLaunch(beforeLaunch) {
  const { design, projects } = useProject()
  const navigate = useNavigate()
  return () => {
    beforeLaunch?.()
    const brandKitEntry = guideEntry(design, {
      active: isGuideActive(),
      iconsTouched: getRecentIcons().length > 0,
    })
    // Coming back to a kit after a gap asks first (the chooser on step one), even
    // when the walkthrough is already running and would resume.
    const chooser = chooserDecision({
      status: workingStatus(design, projects),
      arrival: 'brand-kit',
      flagActive: isGuideActive(),
      editedAt: readEditedAt(),
      session: readSession(),
      pendingSave: hasPendingSave(),
    })
    // A kit that is not asked about this time is the answer for this tab.
    if (chooser.eligible && !chooser.show && readSession() !== SESSION_DONE) markSession(SESSION_ON)
    startGuide()
    const toFirstStep = chooser.show || !brandKitEntry.resume
    const target = chooser.show ? BRAND_KIT_STEPS[0].path : brandKitEntry.path
    // Only the first step reads the arrival marker.
    const arrives = target === BRAND_KIT_STEPS[0].path
    navigate(target, {
      state: toFirstStep || arrives
        ? { ...(arrives ? { brandKitArrival: true } : null), ...(toFirstStep ? { openBrandKitCard: true } : null) }
        : null,
    })
  }
}
