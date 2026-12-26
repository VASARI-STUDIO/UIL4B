import { describe, expect, it } from 'vitest'
import { boardFit, pickerFit } from '../../src/components/palette/board/boardFit'

describe('boardFit', () => {
  it('caps a row at 72, or 96 with two or three colours', () => {
    expect(boardFit({ space: 800, count: 5 }).rh).toBe(72)
    expect(boardFit({ space: 800, count: 3 }).rh).toBe(96)
  })
  it('drops the picture before a row falls under 48', () => {
    const fit = boardFit({ space: 300, count: 5 })
    expect(fit.rh).toBe(60)
    expect(fit.picture).toBe(false)
  })
  it('scrolls ten rows that do not fit, showing half of the next', () => {
    const fit = boardFit({ space: 400, count: 10 })
    expect(fit).toMatchObject({ rh: 44, scroll: true, picture: false })
    expect(fit.height % 44).toBe(22)
  })
  it('tightens the bottom buttons when ten rows miss by a few pixels', () => {
    expect(boardFit({ space: 432, count: 10 })).toMatchObject({ rh: 44, height: 440, tight: true, scroll: false })
    expect(boardFit({ space: 420, count: 10 }).tight).toBeUndefined()
  })
  it('keeps rows at 48 or more while editing', () => {
    expect(boardFit({ space: 200, count: 5, panel: true }).rh).toBe(48)
  })
})

describe('pickerFit', () => {
  it('scrolls the edited row into the rows left above the sheet', () => {
    const fit = pickerFit({ viewport: 664, top: 108, rh: 60, count: 5, picked: 4 })
    expect(fit.scrollTop + fit.height).toBeGreaterThanOrEqual(5 * 60)
    expect(108 + fit.height + fit.sheet).toBe(664)
  })
})
