// What a person pictures when they type a word. One entry per line:
//   words that share it | names of the main drawing, most familiar first | close names | names that are another thing
// A name is matched without its style, size or number, and with its parts in any order.
const TABLE = `
snow snowing | snowflake snow-flake snowflakes snow2 snow3 ac-unit weather-snowflake | cloud-snow snowfall weather-snow weather-snowy snowy snowing heavy-snow light-snow | snow-fort fort castle tent sunrise sunset
snowflake | snowflake snow-flake snowflakes snow2 snow3 ac-unit weather-snowflake brand-snowflake | snow cloud-snow snowy | snow-fort
cold freezing frost frozen winter | snowflake snow-flake snowflakes ac-unit | snow cloud-snow thermometer-cold thermometer-snow ice temperature-cold | snow-fort
sun sunny sunshine | sun sun-medium sunny wb-sunny brightness-high weather-sunny | sun-dim sun-bright brightness cloud-sun sunrise sunset |
rain raining rainy | cloud-rain rain weather-rain weather-rainy rainy cloud-showers | cloud-drizzle drizzle umbrella cloud-rain-wind droplet raindrops |
home house | home house home-simple house-simple | door building |
user person profile account avatar | user user-round | user-circle account account-circle user-square person contact |
money cash | money banknote cash dollar-sign money-bag money-bill money-bills banknotes bills | dollar currency-dollar coins wallet |
love | heart hearts favorite | heart-handshake love like thumbs-up | heart-pulse heart-crack heart-broken heart-break broken-heart hand-love-you love-seat loveseat love-hotel
heart favorite favourite | heart hearts favorite | heart-handshake love thumbs-up | heart-crack heart-broken heart-break broken-heart
search find | search magnifying-glass magnifier magnify | zoom zoom-in file-search search-circle |
time clock hour | clock time clock-circle schedule access-time | watch hourglass timer alarm history |
settings setting preferences | settings gear cog setting | sliders adjustments tune wrench |
food meal restaurant | utensils fork-knife restaurant silverware-fork-knife utensils-crossed tools-kitchen food | pizza burger hamburger chef-hat cooking-pot bowl |
car automobile vehicle | car car-front car-simple car-profile directions-car automobile sedan | car-side taxi truck | card cart carrot carousel caret
music song audio | music music-note music-notes musical-note musical-notes | headphones playlist volume speaker |
mail email envelope | mail envelope email envelope-simple letter | inbox mail-open at-sign send |
phone call telephone | phone telephone call phone-call | smartphone device-mobile mobile headset |
chat message comment | message-circle message chat comment chat-bubble message-square messages | comments chats |
notification notifications bell | bell notification notifications | bell-ring alarm megaphone |
calendar date schedule event | calendar calendar-days calendar-blank calendar-today | calendar-check calendar-month date |
location map-pin gps place | map-pin location location-pin map-marker location-on | pin map navigation |
map | map map-trifold | map-pin route globe compass |
camera | camera | image aperture video photo |
photo | photo image picture | camera images gallery |
image picture photography | image photo picture | images gallery camera |
file document doc paper | file document file-text | files clipboard page |
folder directory | folder folder-simple | folder-open folders archive |
download | download download-simple arrow-down-to-line file-download | cloud-download save import |
upload | upload upload-simple arrow-up-from-line file-upload | cloud-upload share export |
delete trash bin remove | trash trash-can delete bin trash-bin recycle-bin | recycle eraser x |
edit pencil write | pencil edit pen edit-pencil | square-pen file-pen pen-line |
lock password private locked | lock padlock lock-closed lock-simple | lock-keyhole key shield-lock fingerprint |
security secure shield protection | shield security shield-check | lock fingerprint key |
key | key | keys key-round lock |
star rating | star | stars star-half sparkle |
check success done tick correct | check checkmark tick check-mark done | check-circle circle-check checks badge-check |
close cancel | x close xmark dismiss | cross x-circle circle-x ban |
plus add new | plus add | plus-circle circle-plus add-circle |
minus subtract | minus remove subtract | minus-circle |
menu hamburger | menu hamburger hamburger-menu list-menu bars | menu-deep dots list |
arrow arrows | arrow-right arrow-left arrow-up arrow-down arrow | chevron-right caret-right arrow-forward |
back previous | arrow-left chevron-left arrow-back back caret-left | undo corner-up-left |
refresh reload sync | refresh refresh-cw arrows-clockwise arrow-clockwise reload sync arrows-rotate | rotate repeat |
play | play player-play play-arrow | play-circle circle-play video |
pause | pause player-pause | circle-pause stop |
video movie film | video video-camera film camera-video videocam | clapperboard movie |
link url chain | link link-simple chain | unlink external-link |
share | share share-2 share-network share-android ios-share | send forward upload |
filter | filter funnel | sliders sort |
eye view visible show | eye visibility show | eye-off view |
print printer | printer print | file |
copy | copy content-copy clipboard | paste duplicate |
clipboard | clipboard | clipboard-list clipboard-text copy paste |
save | save floppy-disk diskette floppy | download bookmark |
bookmark | bookmark bookmarks | star flag save |
flag | flag | flag-banner bookmark |
tag price label | tag tags price-tag label | percent ticket |
cart checkout trolley | shopping-cart cart shopping-cart-simple | basket shopping-bag |
shop shopping store | shopping-bag store shop storefront | shopping-cart basket receipt |
gift present | gift present gift-box | party-popper cake ribbon |
wallet | wallet | money banknote credit-card |
card credit-card payment | credit-card card | wallet cash |
dollar currency finance | dollar currency-dollar dollar-sign attach-money | coins banknote money |
bank banking | bank building-bank landmark account-balance | piggy-bank vault coins |
building office | building buildings building-office office-building | landmark house |
team people users group | users people user-group users-three group | handshake team |
globe world earth public | globe world earth | globe-hemisphere-west planet map language |
wifi internet wireless | wifi wi-fi | signal router antenna |
battery | battery battery-medium | battery-charging battery-full plug |
energy power electricity bolt lightning | bolt zap lightning flash lightning-bolt | plug battery power |
light bulb idea lightbulb | lightbulb light-bulb bulb | lamp sun sparkles |
moon night | moon crescent-moon moon-stars | night sun |
cloud | cloud | clouds cloud-sun |
wind windy | wind air weather-windy | fan tornado windsock |
storm thunder | cloud-lightning thunderstorm cloud-storm weather-lightning storm | lightning tornado |
temperature thermometer | thermometer temperature thermostat | thermometer-simple gauge |
fire hot flame heat | fire flame | campfire heater thermometer-hot |
water drop liquid | droplet drop water water-drop | waves droplets glass-water |
tree forest | tree tree-pine tree-evergreen trees pine-tree | leaf forest |
leaf nature eco | leaf leaves eco | tree sprout plant |
plant | plant potted-plant plant-pot seedling sprout | leaf flower garden |
flower garden | flower flower-tulip local-florist rose | sprout leaf plant seedling |
animal pet paw | paw paw-print pets | dog cat bird | hot-dog hotdog food-hot-dog
dog puppy | dog | paw bone dog-side | hot-dog hotdog food-hot-dog
cat kitten | cat | paw cat-face |
bird | bird dove | feather egg |
fish | fish | fish-simple shrimp |
coffee cafe | coffee cup-hot mug-hot coffee-cup local-cafe | cup mug tea |
drink beverage | cup glass wine cocktail drink local-drink | coffee mug beer bottle |
pizza | pizza pizza-slice local-pizza | burger food |
apple fruit | apple | cherry banana carrot |
book reading library | book book-open books | notebook library journal |
school education study | graduation-cap school mortarboard academic-cap | book-open backpack pencil |
work job business briefcase | briefcase work | building clipboard laptop |
chart graph analytics stats | chart-bar bar-chart chart-line line-chart chart-pie pie-chart chart | trending-up activity analytics |
task todo checklist | list-checks checklist clipboard-check list-todo tasks task | check-square kanban |
code developer | code brackets code-slash | terminal braces |
database data | database | server storage hard-drive |
server | server | database storage hard-drive |
computer desktop device | monitor laptop computer desktop | tablet keyboard |
laptop | laptop laptop-minimal device-laptop | computer monitor |
mobile smartphone | smartphone device-mobile mobile cellphone iphone | tablet phone |
game gaming controller | gamepad game-controller device-gamepad controller joystick | dice puzzle |
travel trip | plane airplane suitcase luggage | globe passport map |
plane airplane flight | plane airplane flight aeroplane airplane-tilt | takeoff landing rocket |
bus | bus bus-front directions-bus | tram train |
train | train train-front directions-railway | tram subway bus |
bike bicycle cycling | bike bicycle pedal-bike directions-bike | motorbike scooter |
truck delivery shipping | truck local-shipping delivery-truck truck-delivery | package box parcel |
box package parcel | package box cube parcel | archive container |
health medical hospital | hospital heart-pulse stethoscope first-aid medical-cross | cross pill |
fitness gym exercise workout | dumbbell barbell fitness-center | activity running trophy |
help question | help question-mark circle-help help-circle question question-circle | info support lifebuoy |
info information | info circle-info info-circle information | help |
alert | alert-triangle triangle-alert alert alert-circle circle-alert warning | bell notification exclamation |
warning caution danger | alert-triangle triangle-alert warning triangle-exclamation exclamation-triangle | alert-circle circle-alert |
error failure | circle-x x-circle error octagon-x alert-circle | x ban warning |
login signin | login log-in sign-in arrow-right-to-bracket | logout user |
logout signout | logout log-out sign-out arrow-right-from-bracket | login power |
tools tool repair wrench fix | wrench tool tools hammer spanner | screwdriver construction |
like thumbs-up | thumbs-up thumb-up like | heart favorite |
verified | verified badge-check check-badge seal-check patch-check | shield-check check-circle |
fingerprint | fingerprint fingerprint-scan | lock scan |
send | send paper-plane send-horizontal paperplane | mail arrow-up share |
apps grid | apps grid layout-grid grid-view squares-four | dashboard menu |
mic microphone | microphone mic | headphones volume record |
savings | piggy-bank savings | bank coins wallet |
category | category categories shapes | grid tag folder |
campaign | megaphone campaign bullhorn | bell speaker |
toggle switch | toggle switch toggle-right toggle-left toggle-on | sliders |
explore compass | compass explore | map globe |
timer | timer stopwatch | hourglass alarm clock |
stopwatch | stopwatch timer | hourglass alarm clock |
trending | trending-up trend-up trending | chart-line activity trending-down |
dashboard | dashboard layout-dashboard gauge | grid chart |
screen | monitor screen desktop | laptop tv display |
layout | layout layout-panel-left layout-template layout-dashboard | columns grid |
face smile | smile face mood smiley | emoji user |
more | more-horizontal ellipsis dots more-horiz dots-three | more-vertical more-vert |
list | list list-bullets format-list-bulleted | list-checks menu |
text | type text text-t | file-text article |
contact | contact contacts contact-book address-book | user phone mail |
language translate | languages language translate | globe |
news newspaper | newspaper news | article rss megaphone |
unlock | lock-open unlock lock-unlocked | key lock |
history | history clock-history clock-counter-clockwise | clock time |
support | headset headphones support lifebuoy support-agent | help info |
pin | pin pushpin push-pin thumbtack | map-pin location |
`

const clean = (list) => (list || '').split(' ').filter(Boolean)
const SHAPES = new Map()
for (const line of TABLE.trim().split('\n')) {
  const [words, main, near, other] = line.split('|').map(part => part.trim())
  const shape = { main: clean(main), near: clean(near), other: clean(other) }
  for (const word of clean(words)) SHAPES.set(word, shape)
}

/** The words with a curated entry. */
export const MAIN_SHAPE_WORDS = [...SHAPES.keys()]

/** The curated shape for a whole query (lowercase, hyphenated), or for its singular. */
export function mainShapeFor(word) {
  return SHAPES.get(word) ?? (word.length > 3 && word.endsWith('s') ? SHAPES.get(word.slice(0, -1)) : undefined) ?? null
}
