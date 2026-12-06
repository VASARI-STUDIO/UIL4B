// The menu board's files, the one list. p18 (the board) and p29 (the delivered folder) both read it, and RULES.facts in index.js builds its checks from it, so the two pages cannot disagree.
// Each file: [name, format, use, size in KB for Cold Prove's sample book]. A customer's book prints no size (they would not be theirs): name, format and use only.
export const MENU_FILES = [
  ['menu-board.pdf', 'PDF', 'Print, wall board', 248],
  ['menu-board.svg', 'SVG', 'Vector, live text', 58],
  ['menu-board.png', 'PNG', 'Image, for screens', 388],
];
