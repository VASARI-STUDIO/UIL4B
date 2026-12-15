import { BLUE } from './uil4bKit.js'

// The UI L4B kit sample the window's cards print, shared by the desktop pane
// (BookmarkPanes.jsx) and the phone pane (BookmarkPhonePane.jsx). Not computed:
// they show what each tool prints.

/** Semantic colour ramps, 50 to 950; the 500 step is index 5. */
export const SEMANTIC = [
  ['Success', ['#E7F2EC', '#BDD7C4', '#96BCA0', '#70A17E', '#49865D', '#1E6B45', '#145C33', '#0C4D29', '#053E1F', '#013015']],
  ['Warning', ['#FBF0D9', '#E4CEA8', '#C9AE7F', '#AE8F56', '#93712B', '#7A5200', '#654701', '#543B00', '#442F00', '#342300']],
  ['Error', ['#FCEBEA', '#F2C6BE', '#E6A195', '#D77C6D', '#C75445', '#B42318', '#9B190D', '#820E05', '#6A0400', '#530000']],
  ['Information', ['#E9F0F8', '#C3D0E0', '#9CB2CB', '#7694B6', '#5176A0', '#2B5A8A', '#234C78', '#1B3F66', '#143354', '#0C2743']],
]

/** Tints of L4B Blue, 50 to 950, from the palette tool; the 500 step is the brand colour itself (index 5). */
export const TINT = ['#BDC8E5', '#8EABF6', '#789AF2', '#5D86EF', '#4776EB', BLUE, '#1B4BC5', '#173B97', '#102865', '#0A1739', '#05060A']

/** Five kit icons (palette, type, pipette, ruler, sparkles) as the shapes inside a 24px viewBox. */
export const ICON_SET = [
  <><path d="M12 22a1 1 0 0 1 0-20a10 9 0 0 1 10 9a5 5 0 0 1-5 5h-2.25a1.75 1.75 0 0 0-1.4 2.8l.3.4a1.75 1.75 0 0 1-1.4 2.8z" /><circle cx="13.5" cy="6.5" r=".5" fill="currentColor" /><circle cx="17.5" cy="10.5" r=".5" fill="currentColor" /><circle cx="6.5" cy="12.5" r=".5" fill="currentColor" /><circle cx="8.5" cy="7.5" r=".5" fill="currentColor" /></>,
  <path d="m15 16l2.536-7.328a1.02 1.02 1 0 1 1.928 0L22 16m-6.303-2h5.606M2 16l4.039-9.69a.5.5 0 0 1 .923 0L11 16m-7.696-3h6.392" />,
  <><path d="m12 9l-8.414 8.414A2 2 0 0 0 3 18.828v1.344a2 2 0 0 1-.586 1.414A2 2 0 0 1 3.828 21h1.344a2 2 0 0 0 1.414-.586L15 12" /><path d="m18 9l.4.4a1 1 0 1 1-3 3l-3.8-3.8a1 1 0 1 1 3-3l.4.4l3.4-3.4a1 1 0 1 1 3 3zM2 22l.414-.414" /></>,
  <path d="M21.3 15.3a2.4 2.4 0 0 1 0 3.4l-2.6 2.6a2.4 2.4 0 0 1-3.4 0L2.7 8.7a2.41 2.41 0 0 1 0-3.4l2.6-2.6a2.41 2.41 0 0 1 3.4 0Zm-6.8-2.8l2-2m-5-1l2-2m-5-1l2-2m7 11l2-2" />,
  <><path d="M11.017 2.814a1 1 0 0 1 1.966 0l1.051 5.558a2 2 0 0 0 1.594 1.594l5.558 1.051a1 1 0 0 1 0 1.966l-5.558 1.051a2 2 0 0 0-1.594 1.594l-1.051 5.558a1 1 0 0 1-1.966 0l-1.051-5.558a2 2 0 0 0-1.594-1.594l-5.558-1.051a1 1 0 0 1 0-1.966l5.558-1.051a2 2 0 0 0 1.594-1.594zM20 2v4m2-2h-4" /><circle cx="4" cy="20" r="2" /></>,
]
