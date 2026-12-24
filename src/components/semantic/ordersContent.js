export const DRAW_ORDER = ['error', 'warning', 'success', 'info']
export const COMPACT_MESSAGES = { error: 'Card declined', warning: 'Stock is low', success: 'Order sent', info: 'No deliveries' }
export const MESSAGES = {
  error: ['Priya’s card was declined', 'Nothing was charged. Send a new link to pay.', 'Send a new link.', 'Send a new link'],
  warning: ['Inner tubes are running low', '3 left. You use about 6 a week.'],
  success: ['Order 1051 is on its way', 'Tom gets it on Wednesday.'],
  info: ['No deliveries on Friday', 'It’s a public holiday. Orders sent on Thursday arrive on Monday.', 'It’s a public holiday.', 'See dates'],
}

export const roleStyle = (token) => ({
  '--sc-fill': token.rest.fill, '--sc-ink': token.rest.ink,
  '--sc-tint': token.wash, '--sc-text': token.text, '--sc-edge': token.border,
})
