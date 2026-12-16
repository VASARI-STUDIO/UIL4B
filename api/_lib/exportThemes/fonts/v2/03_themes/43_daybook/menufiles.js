// The price board's files, the one list. p18 (the board) and p30 (the delivered folder) both read it, and RULES.facts in index.js builds its checks from it, so the two pages cannot disagree.
// Each file: [name, format, use, size in KB for Marlow Studio's sample book]. A customer's book prints no size (they would not be theirs): name, format and use only.
export const MENU_FILES = [
  ['price-board.pdf', 'PDF', 'Print, wall panel', 248],
  ['price-board.svg', 'SVG', 'Vector, live text', 58],
  ['price-board.png', 'PNG', 'Image, for screens', 388],
];
