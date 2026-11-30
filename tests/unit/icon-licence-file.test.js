// THE LICENSES.txt IN A GROUP DOWNLOAD CARRIES WHAT MIT, ISC AND APACHE ASK FOR.
//
// MIT and ISC: the copyright notice and the licence text with every copy.
// Apache-2.0 section 4(a): a copy of the licence. The file used to hold only a
// name, an author and a link. Every pack is checked here, not only the packs a
// group uses today, so a pack added later cannot ship a download without them.
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { ICON_PACK_CREDITS, packCredit } from '../../src/data/iconPackCredits.js'
import { APACHE_2_0, licenceFileText, licenceText } from '../../src/data/iconLicenceTexts.js'

const NEEDS_TEXT = { MIT: 'Permission is hereby granted', ISC: 'Permission to use, copy, modify', 'Apache-2.0': 'Apache License' }

test('every MIT, ISC and Apache pack has a copyright line', () => {
  for (const [prefix, row] of Object.entries(ICON_PACK_CREDITS)) {
    if (!NEEDS_TEXT[row.spdx]) continue
    assert.ok(typeof row.copyright === 'string' && row.copyright.trim().length > 3, `${prefix} (${row.spdx}) has no copyright line`)
  }
})

test('the file for each such pack holds its copyright line and the licence text', () => {
  for (const [prefix, row] of Object.entries(ICON_PACK_CREDITS)) {
    const needle = NEEDS_TEXT[row.spdx]
    if (!needle) continue
    const file = licenceFileText([prefix])
    assert.ok(file.includes(row.copyright), `${prefix}: copyright line missing from the file`)
    assert.ok(file.includes(needle), `${prefix}: ${row.spdx} text missing from the file`)
    // A pack with its own licenceUrl (MingCute, Carbon) links its upstream LICENSE file; the rest link the SPDX page.
    assert.ok(file.includes(packCredit(prefix).licenceUrl), `${prefix}: licence link missing`)
  }
})

test('the two new packs name their notices exactly', () => {
  const carbon = licenceFileText(['carbon'])
  assert.ok(carbon.includes('Copyright 2015 IBM Corp.'))
  assert.ok(carbon.includes('Apache License') && carbon.includes('Version 2.0, January 2004'))
  assert.ok(carbon.includes('END OF TERMS AND CONDITIONS'))
  assert.ok(!carbon.includes('[yyyy]'), 'the appendix template must not be shipped as if it were a notice')
  assert.ok(carbon.includes('https://github.com/carbon-design-system/carbon/blob/main/LICENSE'))
  const ming = licenceFileText(['mingcute'])
  assert.ok(ming.includes('MingCute Design') && ming.includes('Apache License'))
  assert.ok(ming.includes('https://github.com/Richard9394/MingCute/blob/main/LICENSE'))
})

test('the four MIT packs of batch 2 name their notices exactly and link their own LICENSE', () => {
  const expected = {
    fluent: ['Copyright (c) 2020 Microsoft Corporation', 'https://github.com/microsoft/fluentui-system-icons/blob/main/LICENSE'],
    pixelarticons: ['Copyright (c) 2019 Gerrit Halfmann', 'https://github.com/halfmage/pixelarticons/blob/master/LICENSE'],
    'radix-icons': ['Copyright (c) 2022 WorkOS', 'https://github.com/radix-ui/icons/blob/master/LICENSE'],
    bi: ['Copyright (c) 2019-2024 The Bootstrap Authors', 'https://github.com/twbs/icons/blob/main/LICENSE'],
  }
  for (const [prefix, [copyright, link]] of Object.entries(expected)) {
    const file = licenceFileText([prefix])
    assert.equal(ICON_PACK_CREDITS[prefix].spdx, 'MIT', `${prefix} is MIT`)
    assert.ok(file.includes(copyright), `${prefix}: copyright line`)
    assert.ok(file.includes('Permission is hereby granted, free of charge'), `${prefix}: MIT text`)
    assert.ok(file.includes('The above copyright notice and this permission notice shall be included'), `${prefix}: the condition MIT sets`)
    assert.ok(file.includes(link), `${prefix}: licence link`)
    // The copyright line sits once in the credit and once under the MIT heading, not as a bare author name.
    assert.ok(file.includes(`MIT License\n\n${copyright}`), `${prefix}: the MIT text opens with its own notice`)
  }
})

test('Lucide also carries the MIT text for its Feather-derived icons; CC0 and CC BY point at their licence', () => {
  const lucide = licenceFileText(['lucide'])
  assert.ok(lucide.includes('Copyright (c) 2013-present Cole Bemis') && lucide.includes('Permission is hereby granted'))
  assert.equal(licenceText('CC0-1.0', null), null)
  assert.match(licenceFileText(['simple-icons']), /creativecommons\.org\/publicdomain\/zero/)
  assert.match(licenceFileText(['solar']), /480 Design[\s\S]*creativecommons\.org\/licenses\/by\/4\.0/)
  assert.ok(APACHE_2_0.length > 9000)
})

test('the eight packs of batch 3 name their notices and link their licence', () => {
  const expected = {
    iconamoon: ['CC-BY-4.0', 'Dariush Habibpour', 'https://creativecommons.org/licenses/by/4.0/'],
    'icon-park-outline': ['Apache-2.0', 'Copyright 2019-present Bytedance Inc.', 'https://github.com/bytedance/IconPark/blob/master/LICENSE'],
    'icon-park-solid': ['Apache-2.0', 'Copyright 2019-present Bytedance Inc.', 'https://github.com/bytedance/IconPark/blob/master/LICENSE'],
    'icon-park-twotone': ['Apache-2.0', 'Copyright 2019-present Bytedance Inc.', 'https://github.com/bytedance/IconPark/blob/master/LICENSE'],
    stash: ['MIT', 'Copyright (c) 2022 Pingback LLC', null],
    glyphs: ['MIT', 'Copyright (c) 2018 Goran Spasojevic', null],
    'lets-icons': ['CC-BY-4.0', 'Leonid Tsvetkov', 'https://creativecommons.org/licenses/by/4.0/'],
    mynaui: ['MIT', 'Copyright (c) Praveen Juge', null],
  }
  for (const [prefix, [spdx, copyright, link]] of Object.entries(expected)) {
    const file = licenceFileText([prefix])
    assert.equal(ICON_PACK_CREDITS[prefix].spdx, spdx, `${prefix} licence`)
    assert.ok(file.includes(copyright), `${prefix}: credit line`)
    if (link) assert.ok(file.includes(link), `${prefix}: licence link`)
    if (spdx === 'MIT') assert.ok(file.includes('Permission is hereby granted, free of charge'), `${prefix}: MIT text`)
    if (spdx === 'Apache-2.0') assert.ok(file.includes('Apache License'), `${prefix}: Apache text`)
  }
})

test('the eight batch 4 packs carry their upstream licence, copyright line and credit name', () => {
  const expected = {
    majesticons: ['MIT', 'Copyright (c) 2021 Gerrit Halfmann', 'https://github.com/halfmage/majesticons/blob/main/LICENSE'],
    mage: ['Apache-2.0', 'Mage Icons', 'https://github.com/Mage-Icons/mage-icons/blob/main/License.txt'],
    'akar-icons': ['MIT', 'Copyright (c) 2020 Arturo Wibawa', 'https://github.com/artcoholic/akar-icons/blob/master/LICENSE'],
    'gravity-ui': ['MIT', 'Copyright (c) 2022 YANDEX LLC', 'https://github.com/gravity-ui/icons/blob/main/LICENSE'],
    'ant-design': ['MIT', 'Copyright (c) 2018-present Ant UED', 'https://github.com/ant-design/ant-design-icons/blob/master/LICENSE'],
    tdesign: ['MIT', 'Copyright (c) 2021-present TDesign', 'https://github.com/Tencent/tdesign-icons/blob/main/LICENSE'],
    ion: ['MIT', 'Copyright (c) 2015-present Ionic', 'https://github.com/ionic-team/ionicons/blob/main/LICENSE'],
    hugeicons: ['MIT', 'Copyright (c) 2025 Hugeicons', null],
  }
  for (const [prefix, [spdx, copyright, link]] of Object.entries(expected)) {
    const file = licenceFileText([prefix])
    assert.equal(ICON_PACK_CREDITS[prefix].spdx, spdx, `${prefix} licence`)
    assert.ok(file.includes(copyright), `${prefix}: credit line`)
    if (link) assert.ok(file.includes(link), `${prefix}: licence link`)
    assert.ok(file.includes(spdx === 'MIT' ? 'Permission is hereby granted, free of charge' : 'Apache License'), `${prefix}: licence text`)
  }
  assert.equal(ICON_PACK_CREDITS.mage.name, 'Mage Icons', 'Mage is only ever credited under its own name')
  assert.ok(!Object.keys(ICON_PACK_CREDITS).some((p) => /^hugeicons-/.test(p)), 'no Hugeicons Pro prefix is credited')
})
