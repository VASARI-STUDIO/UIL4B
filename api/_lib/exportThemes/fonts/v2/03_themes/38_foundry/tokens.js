// Quarterday's colour tokens. `C` is the demo data and is read only by the data block in index.js.
// Every page and hook reads colours through tk(theme), which resolves them from theme.colours and theme.roles,
// so a real brand's colours flow through without a fixed hex in a page function.
export const C = { ledger: '#16171A', paper: '#F5F5F2', marigold: '#E8B23A', fern: '#2F6B4F', clay: '#C4664A', marker: '#E9FF64', line: '#DAD8CF' };

// colour roles a page may ask for: ink (the dark neutral), ground (the page), highlight, positive, warning
export function tk(theme) {
  const by = (k, d) => (theme.colours.find((c) => c.key === k) || {}).hex || d;
  const R = theme.roles;
  return {
    ink: by('ink', R.light.action), paper: theme.ground, hi: by('highlight', R.light.warning), pos: by('positive', R.light.success), warn: by('warning', R.light.danger),
    marker: theme.marker, markerInk: theme.inkDark,
    line: R.light.border, raised: R.light.raised, sunk: R.light.sunken, text: R.light.text, quiet: R.light.quiet,
    dline: R.dark.border, draised: R.dark.raised, dsurface: R.dark.surface,
  };
}

// a colour's share of use as a page prints it; under one point it reads "<1%" (Lime, the highlight)
export const sharePct = (share, tot) => { const p = (share / tot) * 100; return p < 1 ? '<1%' : `${Math.round(p)}%`; };
