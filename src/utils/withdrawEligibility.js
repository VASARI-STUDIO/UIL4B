// Whether Settings draws the 14-day withdrawal row. A display gate only: the
// server (withdrawalDecision in api/_lib/billing.js) decides on every request,
// and it is the one that refuses. `withdrawUntil` is the stored close of the
// window, in ms, written by subscriptionDocFields.
export function canShowWithdrawal({ subscription, lifetimeEntitlement = null, now = Date.now() } = {}) {
  if (!subscription) return false
  if (lifetimeEntitlement?.active === true && !lifetimeEntitlement.revokedAt) return false
  if (subscription.cancelAtPeriodEnd) return false
  if (subscription.withdrawal?.state === 'done') return false
  if (subscription.status === 'trialing') return true
  return subscription.status === 'active'
    && Number.isFinite(subscription.withdrawUntil)
    && now < subscription.withdrawUntil
}
