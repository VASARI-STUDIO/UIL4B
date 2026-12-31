// What Big Tuesday has posted, newest first, and what is on the menu slide. The shop opened today; the rest led up to it.
export const MENU = [
  ['Hot salami and jalapeño', 24, 'Red onion, tomato, mozzarella'],
  ['Silverbeet and pecorino', 22, 'Tomato, garlic, chilli oil'],
  ['Olive and goat’s cheese', 23, 'Spinach, oregano, lemon'],
  ['Potato and rosemary', 21, 'Taleggio, sea salt'],
  ['Margherita', 19, 'Tomato, basil, fior di latte'],
]
const SHOP = 'bigtuesdaypizza'
export const POSTS = [
  {
    id: 'open', label: 'Now open, four pictures', slides: ['name', 'idea', 'menu', 'deal'], likes: 214, time: '3h',
    caption: 'The oven’s lit on Sydney Road. Wood-fired pizza from 5 pm, seven nights a week. Tuesday’s the big one.',
    comments: [
      { who: 'marlo.eats.brunny', face: 'glasses', time: '2h', text: 'Walked past at four and the smell nearly got me.' },
      { who: 'hana.and.biscuit', face: 'pizza', time: '1h', text: 'Can you squeeze in two of us tonight?' },
      { who: SHOP, time: '1h', reply: true, text: 'Always. Come at six and ask for the window.' },
    ],
  },
  {
    id: 'soon', label: 'Opens Tuesday', slides: ['soon'], likes: 131, time: '1d',
    caption: 'Dough’s resting. We’re not.',
    comments: [{ who: 'hana.and.biscuit', face: 'pizza', time: '1d', text: 'Setting an alarm.' }],
  },
  {
    id: 'slice', label: 'One big slice', slides: ['slice'], likes: 88, time: '4d',
    caption: 'Seven slices, seven nights. One’s bigger.',
    comments: [
      { who: 'marlo.eats.brunny', face: 'glasses', time: '4d', text: 'Is it Tuesday?' },
      { who: SHOP, time: '4d', reply: true, text: 'It’s Tuesday.' },
    ],
  },
  {
    id: 'fire', label: 'The first fire', slides: ['fire'], likes: 64, time: '6d',
    caption: 'First fire. We ate the evidence.',
    comments: [{ who: 'theo_rides_the_19', face: 'bottle', time: '6d', text: 'Need a taste tester?' }],
  },
]
