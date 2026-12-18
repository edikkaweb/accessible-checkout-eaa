// Deterministic teaching model. No network, persistence, real identity or payment.
export const outcomes = Object.freeze(['accepted', 'declined', 'lost-ok', 'lost-no', 'pending'])

export function order(scenario, reference, quantity = 2, deliveryEUR = 4) {
    if (!outcomes.includes(scenario) || ![1, 2, 3].includes(quantity) || ![0, 4].includes(deliveryEUR)) {
        throw new RangeError('Invalid demo order')
    }
    return {
        reference, scenario, quantity, deliveryEUR, totalEUR: quantity * 24 + deliveryEUR,
        status: 'ready', requests: 0, checks: 0, confirmations: 0, events: []
    }
}

// Read status only for an unresolved attempt. Retrying is a distinct, reviewed action.
// A stale/mismatched attempt or a second click on an obsolete screen has no effect.
export function step(state, action, attempt = state.requests) {
    if (attempt !== state.requests) return state
    const next = {...state}
    switch (action) {
        case 'send':
            if (state.status !== 'ready') return state
            next.requests++
            next.status = next.requests > 1 || state.scenario === 'accepted' ? 'confirmed'
                : state.scenario === 'declined' ? 'declined' : 'unknown'
            break
        case 'check':
            if (state.status !== 'unknown') return state
            next.checks++
            next.status = state.scenario === 'pending' ? 'pending'
                : state.scenario === 'lost-ok' ? 'confirmed' : 'declined'
            break
        case 'review':
            if (state.status !== 'declined') return state
            next.status = 'ready'
            break
        default: return state
    }
    if (next.status === 'confirmed') next.confirmations++
    next.events = [...state.events, {action, attempt: next.requests, status: next.status}]
    return next
}

// Separate experiment: identical delivery of one confirmation for a single order.
// Reusing the same event ID on a different order does not confirm that order.
export function deliver(ledger, notice) {
    if (notice.reference !== ledger.reference || notice.attempt !== ledger.attempt) return ledger
    const known = ledger.ids.includes(notice.id)
    return {
        ...ledger, received: ledger.received + 1,
        ids: known ? ledger.ids : [...ledger.ids, notice.id],
        confirmed: true, receipts: ledger.confirmed ? ledger.receipts : ledger.receipts + 1
    }
}
