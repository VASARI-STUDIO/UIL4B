// The menu's 20px line glyphs. Static, trusted markup; the `mx-` classes are the moving parts the
// hover moments (styles/deferred/menu-moments.css) turn. GLYPHS_ROW adds hidden parts a row's moment needs.
export const GLYPHS = {
  "palette": "<path d=\"M10 3a7 7 0 1 0 0 14c1 0 1.5-.7 1.5-1.4 0-.9-.8-1.2-.8-2s.6-1.3 1.5-1.3H14a3 3 0 0 0 3-3C17 5.8 13.9 3 10 3z\"/><path d=\"M6.5 9.5h0M8.5 6.3h0M12 6.3h0\"/>",
  "semantic": "<rect x=\"3\" y=\"4\" width=\"3.5\" height=\"12\" rx=\"1\"/><rect x=\"8.25\" y=\"7\" width=\"3.5\" height=\"9\" rx=\"1\"/><rect x=\"13.5\" y=\"10\" width=\"3.5\" height=\"6\" rx=\"1\"/><path class=\"mx-dr\" pathLength=\"1\" d=\"M4.75 14.5V6\"/><path class=\"mx-dr mx-dr2\" pathLength=\"1\" d=\"M10 14.5V9\"/><path class=\"mx-dr mx-dr3\" pathLength=\"1\" d=\"M15.25 14.5V12\"/>",
  "tint": "<path d=\"M10 3c3 4 5 6.5 5 9a5 5 0 0 1-10 0c0-2.5 2-5 5-9z\"/><g class=\"mx-rise\"><path d=\"M7.5 12.5h5M8.2 14.8h3.6\"/></g>",
  "gradient": "<rect x=\"3\" y=\"3\" width=\"14\" height=\"14\" rx=\"3\"/><path d=\"M3.5 16.5l13-13\"/><path class=\"mx-dr\" pathLength=\"1\" d=\"M3.5 11.5l8-8\"/><path class=\"mx-dr mx-dr2\" pathLength=\"1\" d=\"M8.5 16.5l8-8\"/>",
  "contrast": "<circle cx=\"10\" cy=\"10\" r=\"7\"/><g class=\"mx-half\"><path d=\"M10 3v14\"/><path d=\"M12.3 4v12M14.8 6v8\"/></g>",
  "font-gallery": "<path d=\"M2.5 16l4-11 4 11M4.1 12.2h4.8\"/><circle cx=\"14.2\" cy=\"13.3\" r=\"2.6\"/><path d=\"M16.8 10.4v5.6\"/>",
  "font-pair": "<path d=\"M2.5 5h7M6 5v11\"/><path d=\"M11.5 9h6M14.5 9v7\"/>",
  "type-scale": "<path class=\"mx-t1\" d=\"M2 13.5h3.4M3.7 13.5V16\"/><path class=\"mx-t2\" d=\"M6.8 10.5h4.4M9 10.5V16\"/><path class=\"mx-t3\" d=\"M12.4 5h6M15.4 5v11\"/>",
  "icons": "<path d=\"M10 3l2.1 4.4 4.8.6-3.5 3.3.9 4.7L10 13.7 5.7 16l.9-4.7L3.1 8l4.8-.6z\"/>",
  "emoji": "<g class=\"mx-face\"><circle cx=\"10\" cy=\"10\" r=\"7\"/><path d=\"M7.5 8.5h0M12.5 8.5h0\" stroke-width=\"2.4\"/><path d=\"M7 12c1.6 1.8 4.4 1.8 6 0\"/></g>",
  "file-converter": "<path class=\"mx-a1\" d=\"M4 7h11l-3-3\"/><path class=\"mx-a2\" d=\"M16 13H5l3 3\"/>",
  "ratio": "<rect x=\"2\" y=\"4\" width=\"16\" height=\"12\" rx=\"2\"/><rect class=\"mx-in\" x=\"6.5\" y=\"7.5\" width=\"7\" height=\"5\" rx=\"1\"/>",
  "3d-converter": "<g class=\"mx-cube\"><path d=\"M10 2.5l6.5 3.7v7.6L10 17.5l-6.5-3.7V6.2z\"/><path d=\"M10 10l6.5-3.8M10 10v7.5M10 10L3.5 6.2\"/></g>",
  "alt-text": "<rect x=\"3\" y=\"4\" width=\"14\" height=\"12\" rx=\"2\"/><path d=\"M7 8h6M10 8v5.5\"/>",
  "soon": "<rect x=\"3.5\" y=\"3.5\" width=\"13\" height=\"13\" rx=\"3\"/><path d=\"M7 10h6\"/>",
  "palette-library": "<rect x=\"3\" y=\"3\" width=\"6\" height=\"6\" rx=\"1.5\"/><rect x=\"11\" y=\"3\" width=\"6\" height=\"6\" rx=\"1.5\"/><rect x=\"3\" y=\"11\" width=\"6\" height=\"6\" rx=\"1.5\"/><rect x=\"11\" y=\"11\" width=\"6\" height=\"6\" rx=\"1.5\"/>",
  "gradient-gallery": "<rect class=\"mx-c1\" x=\"6\" y=\"2.5\" width=\"11.5\" height=\"11.5\" rx=\"2.5\"/><g class=\"mx-c2\"><rect x=\"2.5\" y=\"6\" width=\"11.5\" height=\"11.5\" rx=\"2.5\"/><path d=\"M3 17l10.5-10.5\"/></g>",
  "button-library": "<rect class=\"mx-btn-f\" x=\"2.5\" y=\"6.5\" width=\"15\" height=\"7\" rx=\"3.5\"/><path class=\"mx-btn-l\" d=\"M7 10h6\"/>",
  "inspiration": "<circle cx=\"10\" cy=\"10\" r=\"7\"/><path class=\"mx-needle\" d=\"M10 5.5l1.6 4.5-1.6 4.5-1.6-4.5z\"/>",
  "collections": "<path d=\"M3.5 5.5h13v11h-13z\"/><path d=\"M3.5 8.5h13M6 3.5h8\"/>",
  "guide": "<path d=\"M5 3.5h7.5l2.5 2.5v10.5H5z\"/><path d=\"M7.8 8.5h4.4M7.8 11.5h4.4\"/>",
  "help": "<circle cx=\"10\" cy=\"10\" r=\"7\"/><path d=\"M8 8a2 2 0 1 1 2.8 1.8c-.6.3-.8.7-.8 1.3M10 13.8h0\"/>"
}

export const GLYPHS_ROW = {
  "icons": "<path class=\"mx-i0\" d=\"M10 3l2.1 4.4 4.8.6-3.5 3.3.9 4.7L10 13.7 5.7 16l.9-4.7L3.1 8l4.8-.6z\"/><path class=\"mx-i1\" d=\"M10 16.5s-6.2-3.7-6.2-8.2A3.3 3.3 0 0 1 10 6.6a3.3 3.3 0 0 1 6.2 1.7c0 4.5-6.2 8.2-6.2 8.2z\"/><path class=\"mx-i2\" d=\"M11.2 2.5L4.5 11h5l-.9 6.5L15.5 9h-5z\"/>",
  "help": "<circle cx=\"10\" cy=\"10\" r=\"7\"/><path class=\"mx-q\" d=\"M8 8a2 2 0 1 1 2.8 1.8c-.6.3-.8.7-.8 1.3M10 13.8h0\"/><path class=\"mx-ok\" pathLength=\"1\" d=\"M6.8 10.3l2.2 2.2 4.2-4.6\"/>",
  "guide": "<path d=\"M5 3.5h7.5l2.5 2.5v10.5H5z\"/><path d=\"M7.8 8.5h4.4M7.8 11.5h4.4\"/><path class=\"mx-dr\" pathLength=\"1\" d=\"M7.8 14.5h2.8\"/>",
  "alt-text": "<rect x=\"3\" y=\"4\" width=\"14\" height=\"12\" rx=\"2\"/><path d=\"M7 8h6M10 8v5.5\"/><path class=\"mx-dr\" pathLength=\"1\" d=\"M4 18.8h12\"/>"
}
