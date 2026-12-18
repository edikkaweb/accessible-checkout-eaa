import { order, step, deliver } from './engine.mjs'

const $ = id => document.getElementById(id)
const lang = document.documentElement.lang === 'en' ? 'en' : 'fr'
const t = (fr, en) => lang === 'fr' ? fr : en
const price = n => t(n + ' €', '€' + n)
const make = (tag, text, cls) => {
    const node = document.createElement(tag)
    node.textContent = text
    if (cls) node.className = cls
    return node
}
const action = (label, fn, cls) => {
    const button = make('button', label, cls)
    button.type = 'button'
    button.onclick = () => { if (button.isConnected) fn() }
    return button
}
const focusStep = node => {
    node.tabIndex = -1
    node.focus({preventScroll: true})
    const rect = node.getBoundingClientRect()
    if (rect.top < 105 || rect.bottom > innerHeight - 190) {
        const panel = node.closest('#pay-guide') || node
        panel.scrollIntoView({block:'start'})
    }
}
function download(file, report) {
    const blob = new Blob([JSON.stringify({version:2, simulated:true, lang, ...report}, null, 2)], {type:'application/json'})
    const link = document.createElement('a')
    link.href = URL.createObjectURL(blob)
    link.download = 'edikka-' + file + '-' + lang + '.json'
    link.click()
    setTimeout(() => URL.revokeObjectURL(link.href), 2000)
}

const statusText = {
    unknown: t('Aucune réponse', 'No response'),
    confirmed: t('Paiement confirmé', 'Payment confirmed'),
    declined: t('Paiement refusé', 'Payment declined'),
    ready: t('Commande à relire', 'Order ready for review'),
    pending: t('Statut toujours inconnu', 'Status still unknown')
}
function eventText({action, attempt, status}, amount) {
    if (action === 'review') return t('Relecture avant un nouvel essai','Review before retrying')
    const what = action === 'send' ? t('Demande ', 'Request ') + attempt + ' · ' + price(amount)
        : t('Vérification du statut', 'Status check')
    return what + ' · ' + statusText[status]
}
function eventList(record) {
    return record.events.map(event => make('li',eventText(event, record.totalEUR)))
}

// Guided choices are separate from payment events. An unsafe guess sends nothing.
const challenge = $('pay-decision')
const verify = t('Vérifier la commande','Check the order')
const again = t('Payer à nouveau','Pay again')
const review = t('Relire la commande','Review the order')
const firstLabels = {check:verify, retry:again}
let cases, current, finished
function start(move = false) {
    cases = ['lost-ok','lost-no'].map((scenario, i) => ({
        customer: i ? 'Alex' : 'Camille', first: null,
        record: step(order(scenario, i ? 'ED–053' : 'ED–052'), 'send')
    }))
    current = 0
    finished = false
    draw(move)
}
function change(action) {
    const item = cases[current]
    if (!item.first) item.first = action
    item.record = step(item.record, action)
    draw(true)
}
function draw(move) {
    const {customer, first, record} = cases[current]
    const {reference, status} = record
    const code = customer + ' · ' + t('Cas ', 'Case ') + (current + 1) + '/2'
    $('pay-ref').textContent = code
    $('pay-history').hidden = !first
    $('pay-history').open = false
    $('pay-events').replaceChildren(...eventList(record))
    $('pay-history').querySelector('summary').textContent = t('Journal de commande · ', 'Order log · ') + reference
    const actions = make('div','','pay-actions')
    let title, text
    if (status === 'unknown') {
        if (first === 'retry') {
            title = t('La première demande a peut-être abouti.', 'The first request may have succeeded.')
            text = t('Aucune nouvelle demande n’a été envoyée. Repayer maintenant risquerait de faire doublon. Vérifiez la commande.', 'Your choice sent nothing. Paying again could create a duplicate. Check what the shop received.')
        } else {
            title = current
                ? t('« J’ai aussi cliqué sur “Payer”. Je n’ai pas de reçu. »', '“I clicked Pay too. I didn’t get a receipt.”')
                : t('« J’ai cliqué sur “Payer 52 €”, mais je n’ai rien reçu. »', '“I clicked Pay €52, but I didn’t get a receipt.”')
            text = current
                ? t('Alex a passé une autre commande. Que lui conseillez-vous en premier ?', 'Alex placed a separate order. What should Alex do first?')
                : t('Que doit faire Camille en premier ? Choisissez une réponse.', 'What should Camille do first? Choose one option.')
        }
        actions.append(action(verify, () => change('check')))
        if (!first) {
            const retry = action(again, () => change('retry'), 'ghost')
            retry.setAttribute('aria-describedby','pay-simulation')
            actions.append(retry)
        }
    } else if (status === 'declined') {
        title = t('Le paiement d’Alex a été refusé.', 'Alex’s payment was declined.')
        text = t('La boutique a retrouvé le refus. Alex peut maintenant vérifier le montant et réessayer.', 'The shop found the decline. Alex can now check the amount and try again.')
        actions.append(action(review, () => change('review')))
    } else if (status === 'ready') {
        title = t('Deux carnets et une livraison.', 'Two notebooks and delivery.')
        text = t('2 × 24 € + 4 € de livraison = 52 €. Simulez le nouvel essai d’Alex.', '2 × €24 + €4 delivery = €52. Simulate Alex’s second attempt.')
        actions.append(action(t('Simuler un nouvel essai de 52 €','Simulate a second €52 request'), () => change('send')))
    } else {
        title = current ? t('Le deuxième essai d’Alex a réussi.', 'Alex’s second attempt succeeded.') : t('Camille a déjà payé.', 'Camille has already paid.')
        text = current ? t('Deux demandes, une seule confirmation. Alex a attendu le refus avant de réessayer.', 'Two requests, one confirmation. Alex waited for the decline before retrying.')
            : t('La boutique avait enregistré le paiement. Seule la réponse s’est perdue. Camille n’a rien à payer de plus.', 'The shop had recorded the payment. Only the reply was lost. Camille has nothing more to pay.')
        actions.append(current ? action(t('Voir mon bilan', 'See my summary'), () => report())
            : action(t('Conseiller Alex','Advise Alex'), () => { current = 1; draw(true) }))
    }
    const heading = make('h3', title)
    heading.setAttribute('aria-describedby', 'pay-ref pay-explain')
    const note = make('p', text)
    note.id = 'pay-explain'
    challenge.replaceChildren(heading, note, actions)
    if (move) {
        challenge.dataset.turn = ''
        focusStep(heading)
    }
}
function report(focus = true) {
    finished = true
    $('pay-history').hidden = true
    $('pay-ref').textContent = t('Bilan · par commande','Summary · per order')
    const n = cases.filter(item => item.first === 'check').length
    const title = [
        t('Vous avez conseillé de repayer dans les deux cas.', 'You advised both people to pay again.'),
        t('Vous avez conseillé de vérifier une fois sur deux.', 'You advised checking first on one of the two orders.'),
        t('Vous avez conseillé de vérifier dans les deux cas.', 'You advised both people to check first.')
    ][n]
    const heading = make('h3', title)
    const grid = make('div','','pay-pair')
    for (const {customer, first, record} of cases) {
        const card = make('div')
        card.append(make('h4', customer + ' · ' + record.reference + ' · ' + statusText[record.status]),
            make('p', t('Premier choix : ','First choice: ') + firstLabels[first], 'small'),
            make('p', record.requests === 1 ? t('1 demande · 1 confirmation','1 request · 1 confirmation') : t('2 demandes · 1 confirmation','2 requests · 1 confirmation'), 'pay-count'))
        const list = make('ol', '', 'pay-list')
        list.append(...eventList(record))
        card.append(list)
        grid.append(card)
    }
    const actions = make('div','','pay-actions')
    actions.append(action(t('Exporter mon bilan (JSON)','Export summary (JSON)'), () => download('orders',{cases})),
        action(t('Rejouer les deux cas','Replay both cases'), () => start(true), 'ghost'))
    challenge.replaceChildren(heading, make('p',t('Camille avait déjà payé. Alex a pu réessayer après un refus. Ici, vérifier le statut n’envoie aucune nouvelle demande de paiement.', 'Camille had already paid. Alex could retry after a decline. In this simulator, checking the status sends no new payment request.')),grid,actions)
    if (focus) focusStep(heading)
}

// The editable basket and the two teaching cases never share mutable state.
let stage, record, profile, history
const qty = () => Number($('qty').value)
const fee = () => Number($('demo').querySelector('[name=delivery]:checked').value)
const sum = () => qty() * 24 + fee()
const breakdown = () => qty() + ' × ' + price(24) + ' + ' + price(fee()) + t(' de livraison = ',' delivery = ') + price(sum())
function log(action, label) {
    record = {...record,quantity:qty(),deliveryEUR:fee(),totalEUR:sum()}
    const {quantity, deliveryEUR, totalEUR, requests, confirmations} = record
    const event = {action, quantity, deliveryEUR, totalEUR, requests, confirmations}
    history.push(event)
    $('events').append(make('li', label))
    $('counts').textContent = t('Demandes de paiement', 'Payment requests') + ' · ' + record.requests + ' / ' + t('Confirmations', 'Confirmations') + ' · ' + record.confirmations
}
function show(next, focus = true) {
    stage = next
    for (const item of document.querySelectorAll('[data-pay-step]')) item.hidden = item.id !== next
    if (focus) {
        $('demo').dataset.turn = ''
        focusStep($(next).querySelector('h3'))
    }
}
function update() {
    $('total').textContent = t('Total avec livraison','Total including delivery') + ' · ' + price(sum())
}
function clearError() {
    $('error').hidden = true
    $('code').removeAttribute('aria-invalid')
    $('code').setAttribute('aria-describedby', 'hint')
}
function reset(focus) {
    $('qty').value = '2'
    $('demo').querySelector('[name=delivery][value="4"]').checked = true
    record = order($('scenario').value, 'ED–06' + ($('scenario').selectedIndex + 1))
    profile = null
    history = []
    $('events').replaceChildren()
    $('features').open = false
    $('code').value = ''
    $('receipt').textContent = ''
    $('result').textContent = ''
    $('receipt').hidden = true
    clearError()
    show('basket',focus)
    update()
    log('basket', record.reference + ' · ' + breakdown())
}
function reviewBasket() {
    $('profile').textContent = profile === 'guest' ? t('Sans compte','Guest checkout') : t('Compte de démonstration','Demo account')
    $('summary').textContent = record.reference + ' · ' + breakdown()
    $('pay').textContent = t('Simuler le paiement de ', 'Simulate payment of ') + price(sum())
    log('summary',t('Relecture · ', 'Review · ') + price(sum()))
    show('review')
}
function outcome(action) {
    const next = step(record, action)
    if (next === record) return
    record = next
    const {status, reference, totalEUR} = record
    const messages = {
        unknown:t('Aucune réponse. Vérifiez la commande avant tout nouvel essai.', 'No response. Check your order before retrying.'),
        declined:t('Le refus est confirmé. Votre panier est conservé. Vous pouvez relire la commande et réessayer.', 'The decline is confirmed. Your basket is saved. You can review the order and retry.'),
        confirmed:t('La boutique a enregistré votre commande. Aucun autre paiement à effectuer.', 'The shop has recorded your order. No further payment is needed.'),
        pending:t('La vérification n’a pas abouti. Conservez la référence et contactez le marchand avant de réessayer.', 'The check was inconclusive. Keep your reference and contact the seller before retrying.')
    }
    $('outcome').querySelector('h3').textContent = t('4 sur 4 · ','4 of 4 · ') + statusText[status]
    $('result').textContent = reference + ' · ' + price(totalEUR) + '. ' + messages[status]
    $('check').hidden = status !== 'unknown'
    $('retry').hidden = status !== 'declined'
    $('receipt').hidden = status !== 'confirmed'
    $('receipt').textContent = status === 'confirmed' ? t('Reçu fictif · ','Demo receipt · ') + reference + ' · ' + breakdown() : ''
    log(action,eventText(record.events.at(-1), totalEUR))
    show('outcome')
}
$('scenario').onchange = () => {
    reset(false)
    $('feedback').textContent = record.reference + t(' · Panier et journal réinitialisés.', ' · Basket and log reset.')
}
$('reset').onclick = () => reset(true)
for (const el of $('demo').querySelectorAll('#qty, [name=delivery]')) {
    el.onchange = () => { update(); log('edit',breakdown()) }
}
$('next').onclick = () => profile ? reviewBasket() : show('identity')
$('back').onclick = $('edit').onclick = () => show('basket')
$('guest').onclick = () => {
    profile = 'guest'
    $('code').value = ''
    clearError()
    log('guest',t('Sans compte','Guest checkout'))
    reviewBasket()
}
$('fill').onclick = () => { clearError(); $('code').value = '2468'; $('code').focus() }
$('code').oninput = clearError
$('verify').onclick = () => {
    if ($('code').value !== '2468') {
        $('error').textContent = t('Code incorrect. Entrez 2468 ou continuez sans compte.', 'Incorrect code. Enter 2468 or continue as a guest.')
        $('error').hidden = false
        $('code').setAttribute('aria-invalid','true')
        $('code').setAttribute('aria-describedby','error hint')
        $('code').focus()
        return
    }
    profile = 'demo'
    $('code').value = ''
    log('demo',t('Code fictif vérifié','Demo code checked'))
    reviewBasket()
}
$('pay').onclick = () => { if (stage === 'review') outcome('send') }
$('check').onclick = () => { if (stage === 'outcome') outcome('check') }
$('retry').onclick = () => {
    if (stage !== 'outcome' || record.status !== 'declined') return
    record = step(record,'review')
    reviewBasket()
}
$('save').onclick = () => download('checkout-' + record.scenario,{...record, history})

// A replay is the same message delivered again, never a new payment request.
const notice = {reference:'ED–054', attempt:1, id:'EV–001'}
const initial = () => deliver({reference:notice.reference, attempt:1, received:0, ids:[], confirmed:false, receipts:0}, notice)
let ledger = initial()
function paintReplay() {
    $('received').textContent = $('naive').textContent = ledger.received
    $('safe').textContent = ledger.receipts
    $('replay-status').textContent = ledger.received === 1 ? t('Une notification, un reçu dans les deux boutiques.', 'One notification, one receipt in each shop.')
        : t(ledger.received + ' messages identiques. Sans contrôle, ' + ledger.received + ' reçus. Avec contrôle, un seul reçu. Toujours une seule demande.', ledger.received + ' identical messages. Unchecked, ' + ledger.received + ' receipts. With checks, one receipt. Still one request.')
}
$('repeat').onclick = () => { ledger = deliver(ledger, notice); paintReplay() }
$('restore').onclick = () => { ledger = initial(); paintReplay() }

start()
reset(false)
for (const id of ['pay-guide','demo','pay-replay']) $(id).hidden = false
for (const id of ['fallback','pay-static']) $(id).hidden = true
// Carry only fixed choices in the language link fragment, never an entered code.
// No query parameter, server request, cookie or client storage for the exercise state.
const chapters = ['experiment','simulator','evidence','developers','protocol','resources']
function resumeLink(link) {
    const visible = document.querySelector('#sommaire a[aria-current="location"]')?.hash.slice(1)
    const target = location.hash.slice(1)
    const chapter = chapters.includes(visible) ? visible : target
    if (!chapters.includes(chapter)) return
    let fragment = chapter
    if (chapter === 'experiment' && cases[0].first) {
        const choices = cases.map(c => c.first === 'retry' ? 'r' : c.first === 'check' ? 'v' : '-').join('')
        fragment += '=' + choices + '.' + (finished ? 'done' : current + '.' + cases[current].record.status)
    }
    if (chapter === 'simulator') {
        fragment += '=' + [record.scenario,qty(),fee()].join(',')
    }
    link.hash = fragment
}
function resume() {
    const hash = location.hash.slice(1)
    const guided = /^experiment=([vr])([vr-])\.(done|[01]\.(?:unknown|confirmed|declined|ready))$/.exec(hash)
    const basket = /^simulator=(accepted|declined|lost-ok|lost-no|pending),([123]),([04])$/.exec(hash)
    if (guided) {
        const end = guided[3] === 'done'
        const index = end ? 1 : Number(guided[3][0])
        const status = end ? 'confirmed' : guided[3].slice(2)
        if (!index && !['confirmed','unknown'].includes(status)) return
        if ((!index && guided[2] !== '-') || (status === 'unknown' ? guided[index+1] === 'v' : guided[index+1] === '-')) return
        current = index
        for (let i=0;i<=index;i++) {
            const item = cases[i]
            item.first = ({r:'retry',v:'check'})[guided[i+1]] || null
            for (const action of ['check','review','send']) {
                if (item.record.status === (i === index ? status : 'confirmed')) break
                item.record = step(item.record,action)
            }
        }
        if (end) report(false)
        else draw(false)
    } else if (basket) {
        $('scenario').value = basket[1]
        reset(false)
        $('qty').value = basket[2]
        $('demo').querySelector('[name=delivery][value="'+basket[3]+'"]').checked = true
        history.length = 0
        $('events').replaceChildren()
        log('basket', record.reference + ' · ' + breakdown())
        update()
    } else return
    const chapter = guided ? 'experiment' : 'simulator'
    window.history.replaceState(window.history.state,'','#'+chapter)
    $(chapter).scrollIntoView({block:'start',behavior:'instant'})
}
resume()
for (const link of document.querySelectorAll('.lang-switch a')) {
    if (link.pathname === location.pathname) continue
    for (const type of ['focus','pointerenter','click']) link.addEventListener(type, () => resumeLink(link))
}
