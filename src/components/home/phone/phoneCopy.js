// What the phone sales page's first screen says. DOM-free and shared by the
// component and the served `/` shell (scripts/home-shell.mjs), so the two
// paint the same words.

import { heroHeadlineText } from '../../../data/positioning.js'

export const PHONE_QUERY = '(max-width: 767px)'

// The headline breaks after its comma.
const [before, ...after] = heroHeadlineText().split(', ')
export const PHONE_HEADLINE = Object.freeze([`${before},`, after.join(', ')])

export const PHONE_LEDE = 'Choose colours, fonts and icons that match.'

export const BAND_NAMES = Object.freeze(['Primary', 'Secondary', 'Accent', 'Subtle', 'Deep'])

/** The colours a first visit opens on. */
export const OPENING_PALETTE = Object.freeze(['#2A60E8', '#0F0F10', '#E9C46A', '#DAD8CF', '#1E40AF'])

// The section under it, whose top shows on a tall phone. Before and after the
// first Randomise.
export const COLOURS_HEADING = Object.freeze(['This page changes with your colours.', 'This page is now in your colours.'])
export const COLOURS_LEDE = Object.freeze(['Tap Randomise, then scroll down. The tools below use the same five colours.', 'Scroll down to see them on the tools, or randomise again.'])
export const COLOURS_LINK = 'Open these colours in Palette'

export const NOTE_START = 'Changes the page below'
export const NOTE_KEEP = 'Tap a colour to keep it'
export const NOTE_ALL_KEPT = 'Free a colour to randomise'

// The icons of the first screen, as path data on a 24 grid.
export const PATH_OPEN_LOCK = 'M6 11h12v9H6zM9 11V7a3 3 0 0 1 5.8-1'
export const PATH_SHUT_LOCK = 'M6 11h12v9H6zM9 11V7a3 3 0 0 1 6 0v4'
export const PATH_SHUFFLE = 'M3 7h3.5c5 0 6 10 11 10H21M3 17h3.5c1.7 0 2.9-1.2 3.9-2.7M13.6 9.7C14.6 8.2 15.8 7 17.5 7H21M18 4l3 3-3 3M18 14l3 3-3 3'
export const PATH_ARROW = 'M7 17 17 7M9 7h8v8'
export const FREE_LINE = 'Free to start. No account needed.'
