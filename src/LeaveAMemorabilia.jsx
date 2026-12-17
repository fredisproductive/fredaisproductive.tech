import { useEffect, useLayoutEffect, useRef, useState } from 'react'

import baseImg from './assets/leave-a-memorabilia/base.png'
import carriageImg from './assets/leave-a-memorabilia/carriage.png'
import cardScribbleBack from './assets/leave-a-memorabilia/card-scribble-back.svg'
import cardScribbleFront from './assets/leave-a-memorabilia/card-scribble-front.svg'
import paperUnderlineImg from './assets/leave-a-memorabilia/paper-underline.svg'
import galleryFolderImg from './assets/leave-a-memorabilia/gallery-folder.svg'

const PLACEHOLDER_TEXT = 'live love laugh lol'

/** Typed chars per line — keep low so the sheet barely shifts left. */
const MAX_COLS = 35
const LINE_HEIGHT_PX = 16
/** Sheet feeds up one line at a time and stops 20px from the top of the page. */
const PAPER_TOP_LIMIT_PX = 40
/** Fallback until the sheet is measured against the viewport. */
const PAPER_REST_TOP_PX = 157
/** Horizontal feed per character. */
const CHAR_WIDTH_PX = 13.5
const PAPER_HEADER_FONT_PX = 10
const PAPER_LABEL_FONT_PX = 18
const PAPER_THOUGHT_FONT_PX = 14
const NAME_PLACEHOLDER = 'who are you?'
const MAX_NAME_LENGTH = 30
/** Paper card inside the typewriter group (group origin is the Figma 449,157 frame). */
const PAPER_LEFT = 161.69
const PAPER_W = 394.577
const PAPER_H = 474.337
/** Sheet starts on the design position, then shifts left as you type. */
const PAPER_FEED_START_PX = 0
const PAPER_FEED_MAX_LEFT_PX = 72
/** Distance from the viewport edge to the instructions and to the typewriter. */
const SIDE_MARGIN_PX = 50
/** Right edge of the typewriter body inside its group. */
const TYPEWRITER_SPAN_PX = 89 + 531
/** Body bottom inside the typewriter group, plus a little room for its shadow. */
const TYPEWRITER_STAGE_H = 670
const STACK_QUERY = '(max-width: 767px)'
/** Width where the instructions and typewriter sit side by side without overlapping. */
const SIDE_BY_SIDE_MIN_PX = 1240
/** Instruction copy, in the side-by-side layout. Font size scales with the gap beside the typewriter. */
const INSTRUCTION_LEFT = 151
const INSTRUCTION_TOP = 229
const INSTRUCTION_WIDTH = 387
const INSTRUCTION_HEADING_PX = 24
const INSTRUCTION_BODY_PX = 14
const INSTRUCTION_GAP_PX = 19
const INSTRUCTION_BODY_H = 53
const INSTRUCTION_BLOCK_H = INSTRUCTION_HEADING_PX + INSTRUCTION_GAP_PX + INSTRUCTION_BODY_H
const INSTRUCTION_SCALE_MAX = 1.8
const INSTRUCTION_TYPEWRITER_GAP = 40
const SHEET_FILL = '#EDEDED'
const PAPER_SHADOW = '0 14px 28px rgba(28, 34, 42, 0.16), 0 2px 6px rgba(28, 34, 42, 0.1)'
const CARD_SHADOW = '0 10px 18px rgba(28, 34, 42, 0.16), 0 2px 4px rgba(28, 34, 42, 0.08)'
const TYPEWRITER_SHADOW =
  'drop-shadow(0 16px 18px rgba(28, 34, 42, 0.24)) drop-shadow(0 3px 4px rgba(28, 34, 42, 0.14))'
const FOLDER_SHADOW =
  'drop-shadow(0 28px 34px rgba(20, 26, 34, 0.42)) drop-shadow(0 8px 12px rgba(20, 26, 34, 0.24))'

const emptyLine = () => []

function lineToString(segments) {
  return segments.map((s) => s.ch).join('')
}

function maxPaperUp(restTop) {
  return Math.max(0, restTop - PAPER_TOP_LIMIT_PX)
}

function canFeedLine(line, restTop) {
  return line * LINE_HEIGHT_PX < maxPaperUp(restTop) - 0.5
}

function ensureLine(lines, index) {
  const next = lines.map((ln) => [...ln])
  while (next.length <= index) next.push(emptyLine())
  return next
}

/** Place a character, wrapping the in-progress word when the line is full. */
function insertChar(lines, cursor, ch, color, restTop) {
  const nextLines = ensureLine(lines, cursor.line)

  if (cursor.col < MAX_COLS) {
    const current = [...nextLines[cursor.line]]
    current[cursor.col] = { ch, color }
    nextLines[cursor.line] = current
    return {
      lines: nextLines,
      cursor: { line: cursor.line, col: cursor.col + 1 },
    }
  }

  if (!canFeedLine(cursor.line, restTop)) {
    return { lines, cursor, blocked: true }
  }

  const text = lineToString(nextLines[cursor.line])
  const wordStart = text.lastIndexOf(' ') + 1
  const withNext = ensureLine(nextLines, cursor.line + 1)

  // A space, a finished word, or a word longer than the line starts fresh.
  if (ch === ' ' || wordStart === 0 || wordStart >= text.length) {
    withNext[cursor.line + 1] = ch === ' ' ? emptyLine() : [{ ch, color }]
    return {
      lines: withNext,
      cursor: { line: cursor.line + 1, col: ch === ' ' ? 0 : 1 },
    }
  }

  const word = withNext[cursor.line].slice(wordStart)
  withNext[cursor.line] = withNext[cursor.line].slice(0, wordStart - 1)
  withNext[cursor.line + 1] = [...word, { ch, color }]
  return {
    lines: withNext,
    cursor: { line: cursor.line + 1, col: word.length + 1 },
  }
}

function deleteChar(lines, cursor) {
  const nextLines = lines.map((ln) => [...ln])

  if (cursor.col > 0) {
    nextLines[cursor.line] = nextLines[cursor.line].slice(0, cursor.col - 1)
    return {
      lines: nextLines,
      cursor: { line: cursor.line, col: cursor.col - 1 },
      cleared: false,
    }
  }

  if (cursor.line === 0) {
    return {
      lines: [emptyLine()],
      cursor: { line: 0, col: 0 },
      cleared: true,
    }
  }

  const current = nextLines[cursor.line] || []
  nextLines.splice(cursor.line, 1)
  const prev = cursor.line - 1
  if (current.length === 0) {
    return {
      lines: nextLines,
      cursor: { line: prev, col: nextLines[prev].length },
      cleared: false,
    }
  }

  const room = MAX_COLS - nextLines[prev].length
  nextLines[prev] = [...nextLines[prev], ...current.slice(0, room)]
  const overflow = current.slice(room)
  if (overflow.length > 0) {
    nextLines.splice(prev + 1, 0, overflow)
    return {
      lines: nextLines,
      cursor: { line: prev, col: nextLines[prev].length },
      cleared: false,
    }
  }
  return {
    lines: nextLines,
    cursor: { line: prev, col: nextLines[prev].length },
    cleared: false,
  }
}

function formatDateMdY(d) {
  const mm = String(d.getMonth() + 1).padStart(2, '0')
  const dd = String(d.getDate()).padStart(2, '0')
  const yyyy = d.getFullYear()
  return `${mm}/${dd}/${yyyy}`
}

export default function LeaveAMemorabilia({ onBack }) {
  const [authorName, setAuthorName] = useState('')
  const [now, setNow] = useState(() => new Date())
  const [paperStarted, setPaperStarted] = useState(false)
  const [lines, setLines] = useState([emptyLine()])
  const [cursor, setCursor] = useState({ line: 0, col: 0 })
  const draftRef = useRef({
    paperStarted: false,
    lines: [emptyLine()],
    cursor: { line: 0, col: 0 },
  })
  const [snapshotsOpen, setSnapshotsOpen] = useState(false)
  const [snapshots, setSnapshots] = useState([])

  const rootRef = useRef(null)
  const composerRef = useRef(null)
  const stageRef = useRef(null)
  const nameInputRef = useRef(null)
  const paperRef = useRef(null)
  const [stacked, setStacked] = useState(
    () => typeof window !== 'undefined' && window.matchMedia(STACK_QUERY).matches,
  )
  const [stageScale, setStageScale] = useState(1)
  const [fitScale, setFitScale] = useState(1)
  const [instructionScale, setInstructionScale] = useState(1)
  const paperRestTopRef = useRef(PAPER_REST_TOP_PX)
  const [paperRestTop, setPaperRestTop] = useState(PAPER_REST_TOP_PX)

  const inkColor = '#191717'
  const [limitHint, setLimitHint] = useState(false)
  const atCharLimit =
    paperStarted &&
    cursor.col >= MAX_COLS &&
    !canFeedLine(cursor.line, paperRestTop)
  const rawCarriageX = PAPER_FEED_START_PX - cursor.col * CHAR_WIDTH_PX
  const carriageX = atCharLimit
    ? PAPER_FEED_START_PX
    : Math.max(rawCarriageX, -PAPER_FEED_MAX_LEFT_PX)
  const paperY = -Math.min(cursor.line * LINE_HEIGHT_PX, maxPaperUp(paperRestTop))

  useEffect(() => {
    const tick = () => setNow(new Date())
    tick()
    const id = window.setInterval(tick, 60_000)
    return () => window.clearInterval(id)
  }, [])

  useEffect(() => {
    if (rootRef.current && !snapshotsOpen) {
      rootRef.current.focus()
    }
  }, [snapshotsOpen])

  useLayoutEffect(() => {
    const paper = paperRef.current
    const scroller = paper?.closest('.h-screen')
    if (!paper || !scroller) return

    const measure = () => {
      const transform = getComputedStyle(paper).transform
      const localTy =
        transform && transform !== 'none' ? new DOMMatrix(transform).m42 : 0
      const rect = paper.getBoundingClientRect()
      const scale = paper.offsetWidth ? rect.width / paper.offsetWidth : 1
      const visibleTop = rect.top - localTy * scale
      paperRestTopRef.current = visibleTop
      setPaperRestTop((prev) =>
        Math.abs(prev - visibleTop) < 0.5 ? prev : visibleTop,
      )
    }

    measure()
    window.addEventListener('resize', measure)
    return () => window.removeEventListener('resize', measure)
  }, [cursor.line, stacked, stageScale, fitScale])

  useEffect(() => {
    const mq = window.matchMedia(STACK_QUERY)
    const onChange = () => setStacked(mq.matches)
    onChange()
    mq.addEventListener('change', onChange)
    return () => mq.removeEventListener('change', onChange)
  }, [])

  useLayoutEffect(() => {
    const stage = stageRef.current
    if (!stacked || !stage) return
    const measure = () => {
      const next = Math.min(1, stage.clientWidth / TYPEWRITER_SPAN_PX)
      setStageScale((prev) => (Math.abs(prev - next) < 0.01 ? prev : next))
    }
    measure()
    const observer = new ResizeObserver(measure)
    observer.observe(stage)
    return () => observer.disconnect()
  }, [stacked])

  useLayoutEffect(() => {
    if (stacked) {
      setInstructionScale(1)
      return
    }
    const measure = () => {
      const w = document.documentElement.clientWidth
      const nextFit = Math.min(1, w / SIDE_BY_SIDE_MIN_PX)
      setFitScale((prev) => (Math.abs(prev - nextFit) < 0.01 ? prev : nextFit))

      const typeLeft = w - SIDE_MARGIN_PX - TYPEWRITER_SPAN_PX
      const widthScale =
        (typeLeft - INSTRUCTION_LEFT - INSTRUCTION_TYPEWRITER_GAP) / INSTRUCTION_WIDTH
      const heightScale = (INSTRUCTION_TOP + INSTRUCTION_BLOCK_H - 52) / INSTRUCTION_BLOCK_H
      const next = Math.min(INSTRUCTION_SCALE_MAX, widthScale, heightScale)
      const clamped = Math.max(1, Number.isFinite(next) ? next : 1)
      setInstructionScale((prev) => (Math.abs(prev - clamped) < 0.012 ? prev : clamped))
    }
    measure()
    window.addEventListener('resize', measure)
    return () => window.removeEventListener('resize', measure)
  }, [stacked])

  const focusComposer = () => {
    if (window.matchMedia(STACK_QUERY).matches) {
      composerRef.current?.focus()
    } else {
      rootRef.current?.focus()
    }
  }

  const commitDraft = (draft) => {
    draftRef.current = draft
    setPaperStarted(draft.paperStarted)
    setLines(draft.lines)
    setCursor(draft.cursor)
  }

  const resetPaperForNextGuest = () => {
    commitDraft({
      paperStarted: false,
      lines: [emptyLine()],
      cursor: { line: 0, col: 0 },
    })
    setAuthorName('')
    setLimitHint(false)
    window.requestAnimationFrame(() => focusComposer())
  }

  const handleTakeSnapshot = () => {
    let flatLines = lines.map((ln) => lineToString(ln))
    if (!paperStarted) {
      flatLines = [PLACEHOLDER_TEXT]
    }
    const start = Math.max(0, flatLines.length - 15)
    const slice = flatLines.slice(start)
    const ts = new Date()
    setSnapshots((prev) => [
      ...prev,
      {
        id: `${ts.getTime()}-${prev.length}`,
        at: ts.toISOString(),
        name: authorName.trim() || 'anon',
        lines: slice,
      },
    ])
    resetPaperForNextGuest()
  }

  const advanceLine = () => {
    const draft = draftRef.current
    if (!canFeedLine(draft.cursor.line, paperRestTopRef.current)) {
      setLimitHint(true)
      return
    }
    const nextLine = draft.cursor.line + 1
    commitDraft({
      paperStarted: true,
      lines: ensureLine(draft.lines, nextLine),
      cursor: { line: nextLine, col: 0 },
    })
  }

  const handleKeyDown = (event) => {
    if (snapshotsOpen) return
    if (event.target === nameInputRef.current) return

    if (event.key === 'Tab') {
      event.preventDefault()
      return
    }

    if (event.key === 'Enter') {
      event.preventDefault()
      advanceLine()
      return
    }

    if (event.key === 'Backspace') {
      event.preventDefault()
      const draft = draftRef.current
      if (!draft.paperStarted) return
      const removed = deleteChar(draft.lines, draft.cursor)
      const empty =
        removed.cleared || removed.lines.every((ln) => ln.length === 0)
      setLimitHint(false)
      commitDraft({
        paperStarted: !empty,
        lines: empty ? [emptyLine()] : removed.lines,
        cursor: empty ? { line: 0, col: 0 } : removed.cursor,
      })
      return
    }

    if (event.key.length === 1 && !event.metaKey && !event.ctrlKey && !event.altKey) {
      event.preventDefault()
      const ch = event.key === '\n' ? '' : event.key
      if (!ch || ch === '\r') return

      const printable = ch === ' ' || (ch >= '!' && ch <= '~')
      if (!printable) return

      const draft = draftRef.current
      const baseLines = draft.paperStarted ? draft.lines : [emptyLine()]
      const baseCursor = draft.paperStarted
        ? draft.cursor
        : { line: 0, col: 0 }
      const inserted = insertChar(
        baseLines,
        baseCursor,
        ch,
        inkColor,
        paperRestTopRef.current,
      )
      if (inserted.blocked) {
        setLimitHint(true)
        return
      }
      setLimitHint(false)
      commitDraft({
        paperStarted: true,
        lines: inserted.lines,
        cursor: inserted.cursor,
      })
    }
  }

  const formattedTimestamp = (iso) => {
    const d = new Date(iso)
    return d.toLocaleString(undefined, {
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
    })
  }

  const mono = "'Geist Mono', ui-monospace, monospace"

  return (
    <div className={`relative h-screen w-full ${stacked ? 'overflow-x-hidden overflow-y-auto' : 'overflow-auto'}`}>
      <textarea
        ref={composerRef}
        aria-label="Type your thought"
        className="fixed left-0 top-0 h-px w-px opacity-0"
        onKeyDown={handleKeyDown}
        autoCapitalize="none"
        autoCorrect="off"
        spellCheck={false}
      />
      <div className={stacked ? 'w-full px-4 pb-12 pt-4' : 'w-full pb-16 pt-8'}>
        <div
          className={stacked ? 'relative mx-auto w-full max-w-[720px]' : 'relative w-full'}
          style={
            stacked
              ? undefined
              : fitScale < 1
                ? { height: 920 * fitScale, overflow: 'hidden' }
                : { minHeight: 920 }
          }
        >
          <div
            ref={rootRef}
            tabIndex={0}
            onKeyDown={handleKeyDown}
            className="relative w-full outline-none"
            style={
              stacked
                ? { color: '#000' }
                : {
                    width: fitScale < 1 ? SIDE_BY_SIDE_MIN_PX : '100%',
                    minHeight: 920,
                    color: '#000',
                    transform: fitScale < 1 ? `scale(${fitScale})` : undefined,
                    transformOrigin: 'top left',
                  }
            }
          >
            {stacked && (
              <div className="flex flex-col gap-4">
                <button
                  type="button"
                  onClick={onBack}
                  className="w-fit text-[11px] font-['Manrope'] underline decoration-solid underline-offset-2 opacity-70 hover:opacity-100"
                >
                  ← back to portfolio
                </button>
                <h1
                  className="font-['Source_Serif_4'] italic leading-snug text-black"
                  style={{ fontSize: INSTRUCTION_HEADING_PX * Math.min(1, Math.max(0.68, stageScale)) }}
                >
                  <span>leave a </span>
                  <span className="font-bold">memorabilia</span>
                  <span>{' ⋆｡𖦹°‧★ !'}</span>
                </h1>
                <div
                  className="max-w-full font-['Manrope'] leading-normal text-black"
                  style={{ fontSize: INSTRUCTION_BODY_PX * Math.min(1, Math.max(0.86, stageScale)) }}
                >
                  <p className="mb-0">write something out for me/anyone to read! </p>
                  <p>
                    <span>but don&apos;t try anything </span>
                    <span className="font-bold">fishy</span>
                    <span>...it won&apos;t work...</span>
                    <span className="font-bold">i warned you</span>
                    <span>...</span>
                  </p>
                </div>
                <button
                  type="button"
                  aria-label="view the archive"
                  onClick={() => setSnapshotsOpen(true)}
                  className="relative h-[160px] w-[230px] cursor-pointer border-0 bg-transparent p-0 text-left"
                >
                  <div
                    className="absolute left-[79px] top-0 z-[20] h-[105px] w-[80px] rounded-[5px]"
                    style={{ backgroundColor: SHEET_FILL, boxShadow: CARD_SHADOW }}
                  />
                  <div className="absolute left-[92px] top-[24px] z-[21] h-[25px] w-[60px]" aria-hidden>
                    <img alt="" src={cardScribbleBack} className="h-full w-full object-contain" />
                  </div>
                  <div className="absolute left-0 top-[12px] z-[22] flex h-[120px] w-[102px] items-center justify-center">
                    <div className="flex-none rotate-[-12.78deg]">
                      <div
                        className="h-[105px] w-[80px] rounded-[5px] border border-[rgba(0,0,0,0.08)]"
                        style={{ backgroundColor: SHEET_FILL, boxShadow: CARD_SHADOW }}
                      />
                    </div>
                  </div>
                  <div className="absolute left-[18px] top-[46px] z-[25] h-[35px] w-[60px]">
                    <img alt="" src={cardScribbleFront} className="h-full w-full object-contain" />
                  </div>
                </button>
                <button
                  type="button"
                  onClick={() => setSnapshotsOpen(true)}
                  className="w-fit text-left font-['Source_Serif_4'] text-[12px] italic leading-none text-black underline-offset-2 hover:underline"
                >
                  <span>view the </span>
                  <span className="font-bold">archive </span>
                  <span className="font-bold">{` >`}</span>
                </button>
              </div>
            )}
            {!stacked && (
            <>
            <button
              type="button"
              onClick={onBack}
              className="absolute left-[40px] top-[8px] z-[100] text-[11px] font-['Manrope'] underline decoration-solid underline-offset-2 opacity-70 hover:opacity-100"
            >
              ← back to portfolio
            </button>

            <div
              className="absolute"
              style={{
                left: INSTRUCTION_LEFT,
                top: INSTRUCTION_TOP - (instructionScale - 1) * INSTRUCTION_BLOCK_H,
                width: INSTRUCTION_WIDTH * instructionScale,
              }}
            >
              <h1
                className="font-['Source_Serif_4'] italic leading-none text-black"
                style={{ fontSize: INSTRUCTION_HEADING_PX * instructionScale }}
              >
                <span className="inline-block whitespace-nowrap">
                  <span>leave a </span>
                  <span className="font-bold">memorabilia</span>
                  <span>{' ⋆｡𖦹°‧★ !'}</span>
                </span>
              </h1>

              <div
                className="font-['Manrope'] leading-normal text-black"
                style={{
                  marginTop: INSTRUCTION_GAP_PX * instructionScale,
                  height: INSTRUCTION_BODY_H * instructionScale,
                  fontSize: INSTRUCTION_BODY_PX * instructionScale,
                }}
              >
                <p className="mb-0">
                  write something out for me/anyone to read!{' '}
                </p>
                <p>
                  <span>but don&apos;t try anything </span>
                  <span className="font-bold">fishy</span>
                  <span>...it won&apos;t work...</span>
                  <span className="font-bold">i warned you</span>
                  <span>...</span>
                </p>
              </div>
            </div>

            <button
              type="button"
              aria-label="view the archive"
              onClick={() => setSnapshotsOpen(true)}
              className="absolute left-[147px] top-[347px] z-[20] h-[166px] w-[180px] cursor-pointer border-0 bg-transparent p-0"
            >
              <div
                className="absolute left-[78.71px] top-0 h-[130.924px] w-[100.531px] rounded-[5px]"
                style={{ backgroundColor: SHEET_FILL, boxShadow: CARD_SHADOW }}
              />
              <div
                className="absolute left-[94.4px] top-[29.96px] h-[30.803px] w-[74.401px]"
                aria-hidden
              >
                <img
                  alt=""
                  src={cardScribbleBack}
                  className="h-full w-full object-contain"
                />
              </div>
              <div className="absolute left-0 top-[15.59px] flex h-[149.914px] w-[126.994px] items-center justify-center">
                <div className="flex-none rotate-[-12.78deg]">
                  <div
                    className="h-[130.924px] w-[100.531px] rounded-[5px] border border-[rgba(0,0,0,0.08)]"
                    style={{ backgroundColor: SHEET_FILL, boxShadow: CARD_SHADOW }}
                  />
                </div>
              </div>
              <div className="absolute left-[20.92px] top-[55.48px] z-[5] h-[43.524px] w-[75.076px]">
                <img
                  alt=""
                  src={cardScribbleFront}
                  className="h-full w-full object-contain"
                />
              </div>
            </button>

            <button
              type="button"
              onClick={() => setSnapshotsOpen(true)}
              className="absolute left-[176px] top-[523px] whitespace-pre text-left font-['Source_Serif_4'] text-[12px] italic leading-none text-black no-underline decoration-solid underline-offset-2 hover:underline"
            >
              <span>view the </span>
              <span className="font-bold">archive </span>
              <span className="font-bold">{` >`}</span>
            </button>
            </>
            )}

            {/* Paper shifts left while typing; carriage and keys stay put. */}
            <div ref={stageRef} className={stacked ? 'relative mt-2 w-full' : 'contents'}>
              <div
                className={stacked ? undefined : 'contents'}
                style={stacked ? { height: TYPEWRITER_STAGE_H * stageScale } : undefined}
              >
                <div
                  className={stacked ? 'relative z-[30]' : 'absolute top-[157px] z-[30]'}
                  style={
                    stacked
                      ? {
                          width: TYPEWRITER_SPAN_PX,
                          transform: `scale(${stageScale})`,
                          transformOrigin: 'top left',
                        }
                      : { right: SIDE_MARGIN_PX, width: TYPEWRITER_SPAN_PX }
                  }
                >
              <div
                ref={paperRef}
                className="absolute overflow-hidden rounded-[5px]"
                style={{
                  left: PAPER_LEFT,
                  top: 0,
                  width: PAPER_W,
                  height: PAPER_H,
                  transform: `translate(${carriageX}px, ${paperY}px)`,
                  transition: 'transform 120ms ease-out',
                  backgroundColor: SHEET_FILL,
                  boxShadow: PAPER_SHADOW,
                  zIndex: 2,
                }}
                onClick={focusComposer}
                role="presentation"
              >
                <div
                  className="absolute flex items-baseline gap-4 whitespace-nowrap text-black"
                  style={{
                    left: 24.31,
                    top: 23,
                    right: 16,
                    fontFamily: mono,
                    fontSize: PAPER_HEADER_FONT_PX,
                    lineHeight: 'normal',
                  }}
                >
                  <p className="m-0 shrink-0">
                    <span className="font-bold">date:</span>
                    <span className="font-normal tabular-nums">
                      {` ${formatDateMdY(now)}`}
                    </span>
                  </p>
                  <label className="m-0 flex min-w-0 flex-1 items-baseline">
                    <span className="shrink-0 font-bold">name:</span>
                    <input
                      ref={nameInputRef}
                      type="text"
                      value={authorName}
                      placeholder={NAME_PLACEHOLDER}
                      onChange={(e) =>
                        setAuthorName(e.target.value.slice(0, MAX_NAME_LENGTH))
                      }
                      onClick={(e) => e.stopPropagation()}
                      onKeyDown={(e) => e.stopPropagation()}
                      className="min-w-0 flex-1 border-0 bg-transparent py-0 pl-[1ch] pr-0 font-normal text-black outline-none placeholder:text-black/45"
                      style={{
                        fontFamily: mono,
                        fontSize: PAPER_HEADER_FONT_PX,
                        lineHeight: 'normal',
                      }}
                      maxLength={MAX_NAME_LENGTH}
                      spellCheck={false}
                      aria-label="Your name"
                    />
                  </label>
                </div>
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation()
                    handleTakeSnapshot()
                  }}
                  className="absolute m-0 font-bold text-black underline decoration-solid underline-offset-2"
                  style={{
                    left: 24.31,
                    top: 42,
                    fontFamily: mono,
                    fontSize: PAPER_HEADER_FONT_PX,
                    lineHeight: 'normal',
                  }}
                >
                  done!
                </button>

                <p
                  className="absolute m-0 font-bold text-black"
                  style={{
                    left: 27.31,
                    top: 87,
                    whiteSpace: 'nowrap',
                    fontFamily: mono,
                    fontSize: PAPER_LABEL_FONT_PX,
                    lineHeight: 'normal',
                  }}
                >
                  start your thought here:
                </p>

                <div
                  className="absolute z-[3]"
                  style={{ left: 27.31, top: 141, right: 22 }}
                  onClick={focusComposer}
                >
                  {!paperStarted && (
                    <p
                      className="m-0 font-normal text-black/55"
                      style={{
                        fontFamily: mono,
                        fontSize: PAPER_THOUGHT_FONT_PX,
                        lineHeight: `${LINE_HEIGHT_PX}px`,
                        whiteSpace: 'pre',
                      }}
                    >
                      {PLACEHOLDER_TEXT}
                    </p>
                  )}
                  {paperStarted &&
                    lines.map((segments, idx) => (
                      <div
                        key={idx}
                        style={{
                          height: LINE_HEIGHT_PX,
                          fontFamily: mono,
                          fontSize: PAPER_THOUGHT_FONT_PX,
                          lineHeight: `${LINE_HEIGHT_PX}px`,
                          whiteSpace: 'pre',
                          display: 'flex',
                          color: '#000',
                        }}
                      >
                        {segments.length === 0 ? (
                          <span>&nbsp;</span>
                        ) : (
                          segments.map((seg, i) => (
                            <span key={i} style={{ color: seg.color }}>
                              {seg.ch}
                            </span>
                          ))
                        )}
                      </div>
                    ))}
                </div>
              </div>

              <div
                className="pointer-events-none absolute"
                style={{
                  left: PAPER_LEFT + 27.27,
                  top: 179.44,
                  width: 331.789,
                  height: 32.636,
                  zIndex: 3,
                }}
              >
                <div
                  className="absolute"
                  style={{ inset: '0 -1.21% -24.51% -1.21%' }}
                >
                  <img
                    alt=""
                    src={paperUnderlineImg}
                    draggable={false}
                    style={{
                      display: 'block',
                      width: '100%',
                      height: '100%',
                      maxWidth: 'none',
                    }}
                  />
                </div>
              </div>

              <div
                aria-hidden
                className="pointer-events-none absolute"
                style={{
                  left: 150,
                  top: 598,
                  width: 400,
                  height: 46,
                  zIndex: 1,
                  background:
                    'radial-gradient(ellipse at center, rgba(28,34,42,0.32) 0%, rgba(28,34,42,0) 70%)',
                }}
              />

              <div
                className="pointer-events-none absolute overflow-hidden"
                style={{
                  left: 0,
                  top: 168,
                  width: 607,
                  height: 138,
                  zIndex: 4,
                  filter: TYPEWRITER_SHADOW,
                }}
              >
                <img
                  alt=""
                  src={carriageImg}
                  draggable={false}
                  style={{
                    position: 'absolute',
                    width: '115.37%',
                    height: '360.71%',
                    left: '-6.94%',
                    top: '-128.99%',
                    maxWidth: 'none',
                  }}
                />
              </div>

              {limitHint && (
                <div
                  role="status"
                  className="pointer-events-none absolute z-[40] flex items-center justify-center px-8"
                  style={{ left: 89, top: 219, width: 531, height: 423 }}
                >
                  <p className="limit-hint m-0 rounded-[10px] bg-[#191717]/95 px-4 py-3 text-center font-['Manrope'] text-[13px] leading-snug text-white shadow-[0_12px_24px_rgba(28,34,42,0.28)]">
                    <span className="block whitespace-nowrap">max character limit hit!</span>
                    <span className="block whitespace-nowrap">
                      edit your message or click &quot;done!&quot; once finished :D
                    </span>
                  </p>
                </div>
              )}

              <div
                className="pointer-events-none absolute overflow-hidden"
                style={{
                  left: 89,
                  top: 219,
                  width: 531,
                  height: 423,
                  zIndex: 5,
                  filter: TYPEWRITER_SHADOW,
                }}
              >
                <img
                  alt=""
                  src={baseImg}
                  draggable={false}
                  style={{
                    position: 'absolute',
                    width: '150.72%',
                    height: '134.49%',
                    left: '-25.46%',
                    top: '-17.99%',
                    maxWidth: 'none',
                  }}
                />
              </div>
            </div>
              </div>
            </div>

            <p
              className={
                stacked
                  ? "mt-2 text-center font-['Source_Serif_4'] text-[12px] italic text-black"
                  : "absolute top-[849px] whitespace-nowrap font-['Source_Serif_4'] text-[12px] italic text-black"
              }
              style={stacked ? undefined : { right: SIDE_MARGIN_PX }}
            >
              <span>typewriter graphic and concept from </span>
              <span className="font-bold not-italic">@designteamofone</span>
            </p>
          </div>
        </div>
      </div>

      {snapshotsOpen && (
        <div className="fixed inset-0 z-[200]">
          <button
            type="button"
            className="absolute inset-0 cursor-default"
            style={{
              backdropFilter: 'blur(2px)',
              WebkitBackdropFilter: 'blur(2px)',
              background: 'rgba(251,251,251,0.12)',
            }}
            aria-label="Close gallery"
            onClick={() => setSnapshotsOpen(false)}
          />
          <div
            className="absolute left-1/2 -translate-x-1/2"
            style={{
              top: 'clamp(12px, 6vh, 150px)',
              bottom: 'clamp(12px, 6vh, 150px)',
              width: 'min(1200px, calc(100vw - 16px))',
            }}
          >
            <div
              className="pointer-events-none absolute"
              style={{ inset: 0 }}
            >
              <img
                alt=""
                src={galleryFolderImg}
                draggable={false}
                style={{
                  display: 'block',
                  width: '100%',
                  height: '100%',
                  maxWidth: 'none',
                  filter: FOLDER_SHADOW,
                }}
              />
            </div>
            <div className="absolute inset-x-3 bottom-3 top-[12%] flex flex-col sm:inset-x-10 sm:bottom-7 sm:top-[8%]">
            <div className="flex items-start justify-between gap-3 pb-2">
              <div className="min-w-0">
                <h2 className="mb-2 font-['Source_Serif_4'] text-[18px] font-bold italic leading-[1.45] sm:text-[20px] sm:leading-[1.6]">
                memorabilia archive *ੈ✩‧₊˚
                </h2>
                <p className="font-['Manrope'] text-[12px] leading-[1.7] text-[#4b5563]">
                  see what others left behind and then leave your own (~˘▾˘)~
                </p>
              </div>
              <button
                type="button"
                onClick={() => setSnapshotsOpen(false)}
                className="shrink-0 text-[11px] font-['Manrope'] underline decoration-solid underline-offset-2 opacity-70 hover:opacity-100"
              >
                close
              </button>
            </div>
            <div className="min-h-0 flex-1 overflow-y-auto pb-2">
              {snapshots.length === 0 && (
                <p className="font-['Manrope'] text-[12px] text-[#6b7280]">
                  no memorabilia yet — press done! on the paper.
                </p>
              )}
              {snapshots.length > 0 && (
                <div className="flex flex-wrap items-start gap-4">
                  {snapshots
                    .slice()
                    .reverse()
                    .map((snap) => (
                      <div
                        key={snap.id}
                        className="w-fit max-w-full rounded-[7px] border border-[#e5e7eb] bg-white px-3 py-2 shadow-[0_5px_8px_-4px_rgba(28,34,42,0.45)] sm:max-w-[260px]"
                      >
                        <p className="mb-1 font-['Manrope'] text-[9px] text-[#6b7280]">
                          {snap.name}
                        </p>
                        {snap.lines.map((ln, idx) => (
                          <p
                            key={idx}
                            className="font-['PT_Serif'] text-[10px] leading-snug text-[#111827] whitespace-pre-wrap"
                          >
                            {ln || ' '}
                          </p>
                        ))}
                        <p className="mt-2 font-['Manrope'] text-[9px] text-[#6b7280]">
                          {formattedTimestamp(snap.at)}
                        </p>
                      </div>
                    ))}
                </div>
              )}
            </div>
            </div>
          </div>
        </div>
      )}

    </div>
  )
}
