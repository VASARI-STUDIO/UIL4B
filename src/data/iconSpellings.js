// Spellings the icon search knows about. Small and static: the ranking reads it too.

// Right word -> wrong spellings that icon names are filed under. Found with
// scripts/find-icon-misspellings.mjs and checked by hand; a search for the right word finds
// their icons too (scripts/save-icon-misfiled.mjs) and ranks them as if spelled right.
export const ICON_WRONG_SPELLINGS = {
  archive: ['arhive'],
  balloon: ['ballon'],
  bridge: ['brdige'],
  calendar: ['calender'],
  circle: ['cicrle'],
  column: ['colum', 'colums'],
  compass: ['compas'],
  dashboard: ['darhboard'],
  department: ['departement'],
  diamond: ['dimond'],
  disabled: ['disabaled'],
  document: ['docment'],
  dribbble: ['dribble'],
  duplicate: ['dublicate'],
  dumbbell: ['dumbbel'],
  ethereum: ['etherium'],
  failed: ['faild'],
  forward: ['foward'],
  headphone: ['heaphone'],
  height: ['hight'],
  horizontal: ['horizonal'],
  hourglass: ['hhourglass'],
  label: ['lable'],
  liquid: ['lidquid'],
  magnifier: ['magnifer'],
  mapping: ['maping'],
  pavilion: ['pavilon'],
  portrait: ['potrait'],
  receipt: ['reciept'],
  receive: ['recieve'],
  shield: ['shiled', 'chield'],
  speech: ['speach'],
  square: ['squre'],
  steering: ['streering'],
  stroller: ['steoller'],
  subtract: ['substract'],
  success: ['sucess'],
  support: ['suport'],
  timer: ['tumer'],
  transfer: ['transger'],
  triangle: ['trinangle'],
  twitch: ['twtich'],
  vision: ['vison'],
  wallpaper: ['walpaper'],
  wordmark: ['workmark'],
  youtube: ['youtobe'],
}

// Slips people make that are too far from the word for the general rule to be sure of.
const COMMON_SLIPS = 'restraunt:restaurant resteraunt:restaurant restaraunt:restaurant ladar:ladder lader:ladder massege:message lightening:lightning cactsu:cactus serach:search sunglases:sunglasses magnifing:magnifying folde:folder bulp:bulb glases:glasses medle:medal peper:pepper heathcare:healthcare surfbord:surfboard'

/** Wrong spelling -> right word. */
export const RIGHT_SPELLING = new Map(Object.entries(ICON_WRONG_SPELLINGS).flatMap(([right, wrong]) => wrong.map((w) => [w, right])).concat(COMMON_SLIPS.split(' ').map((pair) => pair.split(':'))))

/** An icon name with its misspelt parts put right. */
export const respellName = (name) => String(name).split('-').map((part) => RIGHT_SPELLING.get(part) ?? part).join('-')
