import { useEffect, useId, useMemo, useRef, useState } from 'react'
import useExportDesign from '../../hooks/useExportDesign'
import { useSubscription } from '../../contexts/SubscriptionContext'
import { readExportTemplates, EXPORT_TEMPLATES } from '../../config/exportTemplates'
import { templateThumb } from '../../utils/exportTemplateThumb'
import { LOCKED_READABLE_LINES, STYLE_GUIDE_SCALE, bundleTreeLines, freePreviewKey, previewLines } from '../../utils/exportFreePreview'
import { buildCodeFile, codeFileName, isCodeFile } from '../../utils/codeFiles'
import { formatFileName } from '../../utils/exportFileName'
import { documentProjectName, exportProjectName } from '../../utils/projectFileName'
import '../../styles/pages/export-preview.css'

// A real render of a free export, drawn from the person's own design: the UI kit's
// template picture, the style guide sheet, or the first lines of the stylesheet or
// token file. Never a mock-up.
//
//   kind       'kit' | 'guide' | 'code' | 'bundle' (the app-ready zip, as its folder tree)
//   file       a Code file id (utils/codeFiles.js); only read when kind is 'code'
//   project    the project's name as typed, for the file name over the code
//   watermark  true while the account is free: the guide sheet carries the UIL4B
//              mark and the JSON file a credit in its description, as the real file does
//
// The design is read the way the rest of the export code reads it (useExportDesign),
// so a tool's live, unsaved preview is shown as well as a saved project.
//
// The box is reserved before anything lands (fixed height, flat fill), so nothing
// below it moves. While a new picture draws, the old one of the same kind stays; the
// box never shows a spinner. The guide generator and the token builders load on
// demand, so nobody who never opens those rows pays for them.

// The files that open with a block comment the preview steps past: the stylesheet's
// naming guide and the Tailwind file's usage note.
const COMMENT_LED = new Set(['css', 'tailwind', 'tailwind-v3'])
const FAILED_LINE = 'The preview didn’t draw. Your file isn’t affected.'

export default function ExportFreePreview({ kind, file = 'css', watermark = true, project, scope = 'system', locked = false }) {
  const labelId = useId()
  const design = useExportDesign()
  // The semantic sheet is a Pro file the dialog does not pass `locked` for (that is for the code files), so it reads the plan itself.
  const { isPro, planKnown } = useSubscription() || {}
  const sheetLocked = kind === 'semantic' && (locked || (planKnown !== false && !isPro))
  // The name the download prints: the dialog's project (a tool's design has none of its own), else the design's, else the stand-in.
  const projectName = documentProjectName(project || exportProjectName({ design }))
  // The name the file will download under, which heads the code. The dialog passes the
  // open project's name; with none, it is the design's own.
  const savedAs = kind === 'code' && isCodeFile(file)
    ? codeFileName(file, project ?? design?.name)
    : kind === 'bundle' ? formatFileName(project ?? design?.name, 'app-bundle') : ''
  const template = readExportTemplates(design).kit
  const key = useMemo(
    () => freePreviewKey({ kind, file, watermark, projectName, design, template, project, scope }),
    [kind, file, watermark, projectName, design, template, project, scope],
  )

  const [state, setState] = useState({ key: '', shown: null, failed: false })
  const [attempt, setAttempt] = useState(0)
  // The kit picture is a file on the site, so it needs no draw; only its load can fail.
  const [badSrc, setBadSrc] = useState('')
  const urlRef = useRef(null)
  // Names each finished picture, so a new one is a new element and fades in.
  const seqRef = useRef(0)

  const kitPic = kind === 'kit' ? templateThumb({ format: 'kit', id: template }) : null

  useEffect(() => {
    if (!design || kind === 'kit') return undefined
    let live = true
    const done = (shown) => {
      if (live) setState({ key, shown: { kind, id: (seqRef.current += 1), ...shown }, failed: false })
    }
    const fail = () => { if (live) setState((s) => ({ key, shown: s.shown, failed: true })) }

    if (kind === 'guide') {
      import('../../utils/styleGuideRaster')
        .then(({ renderStyleGuideImage, A4 }) => renderStyleGuideImage(design, { projectName, watermark, scale: STYLE_GUIDE_SCALE })
          .then((blob) => {
            if (!live) return
            const url = URL.createObjectURL(blob)
            if (urlRef.current) URL.revokeObjectURL(urlRef.current)
            urlRef.current = url
            done({ src: url, width: Math.round(A4.width * STYLE_GUIDE_SCALE), height: Math.round(A4.height * STYLE_GUIDE_SCALE) })
          }))
        .catch(fail)
    } else if (kind === 'semantic') {
      import('../../utils/semanticSheetPaint')
        .then(({ renderSemanticSheet, SHEET }) => renderSemanticSheet(design, { projectName, watermark: false, scale: 1 })
          .then((blob) => {
            if (!live) return
            const url = URL.createObjectURL(blob)
            if (urlRef.current) URL.revokeObjectURL(urlRef.current)
            urlRef.current = url
            done({ src: url, width: SHEET.width, height: SHEET.height })
          }))
        .catch(fail)
    } else if (kind === 'bundle') {
      // The zip's folder tree, from the path list a test holds equal to what the download is made of.
      import('../../utils/appBundlePaths')
        .then(({ appBundlePaths }) => done({ lines: bundleTreeLines(appBundlePaths(project)) }))
        .catch(fail)
    } else {
      buildCodeFile(file, design, { projectName, watermark, scope })
        .then((text) => done({ lines: previewLines(text, { skipLeadingComment: COMMENT_LED.has(file) }) }))
        .catch(fail)
    }
    return () => { live = false }
    // `key` folds in every input the picture is drawn from; `attempt` is "Try again".
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key, attempt])

  // Object URLs are released when the preview goes (a replaced one is released as it is replaced).
  useEffect(() => () => {
    if (urlRef.current) URL.revokeObjectURL(urlRef.current)
    urlRef.current = null
  }, [])

  const tryAgain = () => {
    setBadSrc('')
    setState((s) => ({ ...s, failed: false }))
    setAttempt((n) => n + 1)
  }

  const kitFailed = kind === 'kit' && (!kitPic || badSrc === kitPic.src)
  const failed = kind === 'kit' ? kitFailed : state.key === key && state.failed
  // Nothing from another kind, and nothing while the design is unknown.
  const shown = kind !== 'kit' && design && state.shown?.kind === kind ? state.shown : null
  const kitName = EXPORT_TEMPLATES.kit.find((t) => t.id === template)?.name

  let body = null
  if (failed) {
    body = (
      <div className="xfp-failed" role="status">
        <p>{FAILED_LINE}</p>
        <button type="button" className="xfp-retry" onClick={tryAgain}>Try again</button>
      </div>
    )
  } else if (kind === 'kit' && kitPic) {
    body = (
      <img
        key={`${kitPic.src}|${attempt}`}
        className="xfp-img xfp-in" data-pin-nopin="true"
        src={kitPic.src}
        srcSet={kitPic.srcSet}
        sizes="240px"
        alt={`Your UI kit in the ${kitName} layout`}
        onError={() => setBadSrc(kitPic.src)}
        draggable="false"
      />
    )
  } else if (shown?.src) {
    body = (
      <img
        key={shown.id}
        className="xfp-img xfp-in" data-pin-nopin="true"
        data-locked={sheetLocked ? '' : undefined}
        src={shown.src}
        width={shown.width}
        height={shown.height}
        alt={kind === 'semantic' ? 'Your semantic colour sheet, an A4 landscape page' : 'Your style guide, an A4 sheet'}
        draggable="false"
      />
    )
  } else if (shown?.lines && locked && kind === 'code') {
    // A Pro file on a free account: the first lines read, the rest are the same real lines behind a blur, under a lock. The blurred
    // lines are hidden from assistive tech and cannot be selected.
    const read = shown.lines.slice(0, LOCKED_READABLE_LINES)
    const veiled = shown.lines.slice(LOCKED_READABLE_LINES)
    body = (
      <pre className="xfp-code xfp-locked xfp-in" key={shown.id} role="group" aria-labelledby={labelId}>
        <code>{read.join('\n')}</code>
        {veiled.length > 0 && <code className="xfp-veil" aria-hidden="true">{'\n'}{veiled.join('\n')}</code>}
      </pre>
    )
  } else if (shown?.lines) {
    body = (
      <pre className="xfp-code xfp-in" key={shown.id} role="group" aria-labelledby={labelId}>
        <code>{shown.lines.join('\n')}</code>
      </pre>
    )
  }

  // The label is always present for code, so it never shifts the box.
  return (
    <div className="xfp" data-kind={kind}>
      {(kind === 'code' || kind === 'bundle') && (
        <p className="xfp-label" id={labelId}>
          <span className="xfp-file">{savedAs}</span>
          <span className="xfp-cap">{kind === 'bundle' ? 'Inside' : 'First lines'}</span>        </p>
      )}
      <div className="xfp-box" data-state={failed ? 'failed' : body ? 'ready' : 'loading'} aria-busy={!failed && !body}>
        {body}
        {((locked && kind === 'code' && shown?.lines) || (sheetLocked && shown?.src)) && !failed && (
          <span className="xfp-lock">
            <svg viewBox="0 0 24 24" width="16" height="16" fill="none" aria-hidden="true"><rect x="5" y="11" width="14" height="9" rx="2" stroke="currentColor" strokeWidth="1.8" /><path d="M8 11V8a4 4 0 0 1 8 0v3" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" /></svg>
            Pro file
          </span>
        )}
      </div>
    </div>
  )
}
