// Pro: "Design system for AI tools". A DESIGN.md and a Claude skill (SKILL.md + tokens.css), written from the theme data the Book used:
// colour roles with hex and ratios, the uiType ladder, space and radii, voice, write-this-not-this, logo rules, and the system's device.
import { ratioText } from '../tones.js';
import { slug } from './facts.js';

const kebab = (k) => k.replace(/[A-Z]/g, (m) => '-' + m.toLowerCase());
const title = (k) => k.replace(/([A-Z])/g, ' $1').replace(/^./, (m) => m.toUpperCase());
const cell = (s) => String(s).replace(/\|/g, '\\|');

// tokens.css for the skill: the roles as custom properties, light by default, dark on [data-theme="dark"] and by system setting.
export function tokensCss(theme) {
  const block = (R, ind) => Object.entries(R).map(([k, v]) => `${ind}--${kebab(k)}: ${v};`).join('\n');
  const F = theme.fonts, r = theme.radius;
  return `/* ${theme.brand.name} tokens. Light is the default; dark follows the system or [data-theme="dark"]. */
:root {
${block(theme.roles.light, '  ')}
  --font-display: ${F.display};
  --font-body: ${F.body};
  --font-mono: ${F.mono};
${Object.entries(r).map(([k, v]) => `  --radius-${kebab(k)}: ${v}px;`).join('\n')}
}
@media (prefers-color-scheme: dark) {
  :root:not([data-theme="light"]) {
${block(theme.roles.dark, '    ')}
  }
}
[data-theme="dark"] {
${block(theme.roles.dark, '  ')}
}
`;
}

function colourSection(theme) {
  const L = theme.roles.light, D = theme.roles.dark;
  const ground = (R, k) => (k === 'actionLabel' ? R.action : ['surface', 'raised', 'sunken'].includes(k) ? R.surface : R.surface);
  const rows = Object.keys(L).map((k) => {
    const grounds = ['surface', 'raised', 'sunken'].includes(k);
    // a theme's dark roles may lack a status colour (Daybook has no dark success, warning or danger): leave those cells empty
    const lr = grounds ? '' : ratioText(L[k], ground(L, k)), dr = grounds || !D[k] ? '' : ratioText(D[k], ground(D, k));
    return `| ${title(k)} | \`--${kebab(k)}\` | ${L[k]} | ${lr} | ${D[k] || ''} | ${dr} |`;
  }).join('\n');
  const brand = theme.colours.map((c) => `| ${cell(c.name)} | ${c.hex} | ${cell(c.role)} | ${c.share}% |`).join('\n');
  return `## Colour

Brand colours. Each one means one thing, so use it only for that.

| Colour | Hex | Meaning | Share of a page |
|---|---|---|---|
${brand}

Roles, light and dark. Ratios are measured on Surface (Action label on Action). Grounds have no ratio.

| Role | Token | Light | Ratio | Dark | Ratio |
|---|---|---|---|---|---|
${rows}

${theme.brand.harmony || ''}
`;
}

function typeSection(theme) {
  const rows = theme.uiType.map((u) => `| ${cell(u.name)} | ${u.size} px | ${u.line} px | ${u.weight} | ${cell(u.use)} |`).join('\n');
  const faces = theme.faceInfo.map((f) => `- ${f.role}: ${f.family}, weights ${f.weights}. ${f.licence}.`).join('\n');
  return `## Type

${faces}

| Step | Size | Line | Weight | Use |
|---|---|---|---|---|
${rows}

Numbers that sit in columns use tabular figures.
`;
}

function spaceSection(theme) {
  const r = theme.radius;
  return `## Space and shape

- Space sits on an 8 px baseline: 8, 16, 24, 32, 48, 64, 96.
- Radii: ${Object.entries(r).map(([k, v]) => `${k} ${v} px`).join(', ')}.
- Hairlines are 1 px in the border colour. Keep one elevation language and use it everywhere.
`;
}

function voiceSection(theme) {
  const B = theme.brand;
  const voice = B.voice.map((v) => `- ${v.t} Example: "${v.ex}"`).join('\n');
  const words = B.words.map((w) => `| ${cell(w.write)} | ${cell(w.not)} | ${cell(w.why)} |`).join('\n');
  return `## Voice

The line: "${B.line}"

${voice}

Write this, not this.

| Write this | Not this | Why |
|---|---|---|
${words}
`;
}

function logoSection(theme) {
  return `## Logo

- ${theme.brand.markNote}
- Versions: symbol, wordmark and lockup, on light, dark and brand grounds. Use the files from the logo download, never a redraw.
- Clear space on every side is x, the cap height of the wordmark.
- Minimum sizes: symbol 16 px on screen and 5 mm in print; lockup 24 px tall on screen and 8 mm tall in print.
- Do not stretch or squash it, recolour it outside the palette, rotate it, crowd it with other marks, set it on a ground that hides it, or redraw the wordmark in another face.
`;
}

function deviceSection(theme) {
  const d = theme.brand.deviceNote, rules = theme.brand.rules || [];
  return `## The system's device

${d ? `${d.what} ${d.where}` : ''}

${d ? d.dos.map((x) => `- ${x}`).join('\n') : ''}

Rules:

${rules.map((x) => `- ${x}`).join('\n')}
`;
}

export function designMd(theme) {
  const B = theme.brand;
  return `# ${B.name} design system

${B.description}

For: ${B.audience}

Use this file when you build screens, documents or copy for ${B.name}. The same values are in \`tokens.css\`.

${deviceSection(theme)}
${colourSection(theme)}
${typeSection(theme)}
${spaceSection(theme)}
${voiceSection(theme)}
${logoSection(theme)}`;
}

export function skillMd(theme) {
  const B = theme.brand, name = `${slug(B.name)}-design`;
  const L = theme.roles.light;
  return `---
name: ${name}
description: Build screens, documents and copy in ${B.name}'s visual system: its colours, type, spacing, voice and logo rules. Use when making anything for ${B.name}.
---

# ${B.name} design

${B.description}

Read \`DESIGN.md\` in this folder for the full system. Link \`tokens.css\` into anything you build, and use the custom properties instead of copying hex values.

## Quick rules

${(B.rules || []).map((x) => `- ${x}`).join('\n')}
- Page ground ${L.surface}, text ${L.text}, action ${L.action}. Every text colour keeps at least 4.5:1 on its ground.
- Type: ${theme.faceInfo.map((f) => f.family).join(' and ')}. ${theme.uiType.map((u) => `${u.name} ${u.size}/${u.line}`).join(', ')}.
- Voice: ${B.voice.map((v) => v.t.replace(/\.$/, '')).join('; ')}.
- Use the supplied logo files. Never redraw the logo.
`;
}

// The AI group as a file map: DESIGN.md, and the skill folder (SKILL.md, DESIGN.md, tokens.css).
export function aiFiles(theme) {
  const slugName = slug(theme.brand.name), design = designMd(theme), skill = skillMd(theme), tok = tokensCss(theme);
  return {
    design,
    skill: { [`${slugName}-design/SKILL.md`]: skill, [`${slugName}-design/DESIGN.md`]: design, [`${slugName}-design/tokens.css`]: tok },
  };
}
