// Run from the downloaded kit with Node.js. The oracle below does not call the engine.
import assert from 'node:assert/strict'
import {createHash} from 'node:crypto'
import {readFileSync, writeFileSync} from 'node:fs'

const adjacent = file => new URL(file,import.meta.url)
const src = process.argv.includes('--source') ? adjacent('../../asset/js/labs/checkout/engine.mjs') : adjacent('engine.mjs')
const {order, step, deliver} = await import(src)
const engineSHA256 = createHash('sha256').update(readFileSync(src)).digest('hex')
const oracle = {
    accepted: ['confirmed',1,0,1],
    declined: ['declined',2,0,1],
    'lost-ok': ['unknown',1,1,1],
    'lost-no': ['unknown',2,1,1],
    pending: ['unknown',1,1,0]
}
const runs = []
for (const [scenario,[first,requests,checks,confirmations]] of Object.entries(oracle)) {
    for (const [quantity,subtotal] of [[1,24],[2,48],[3,72]]) for (const deliveryEUR of [0,4]) {
        let s = order(scenario,'ED–060',quantity,deliveryEUR)
        assert.equal(s.totalEUR,subtotal+deliveryEUR)
        const sent = step(s,'send')
        assert.equal(sent.status,first)
        assert.equal(step(sent,'send'),sent, 'double activation')
        assert.equal(step(sent,'check',0),sent, 'stale status check')
        s = sent
        if (first === 'unknown') {
            assert.equal(step(s,'review'),s)
            s = step(s,'check')
            assert.equal(s.status,({'lost-no':'declined','lost-ok':'confirmed',pending:'pending'})[scenario])
            assert.equal(s.requests,1)
        }
        if (requests === 2) {
            assert.equal(step(s,'send'),s)
            s = step(s,'review')
            assert.equal(s.status,'ready')
            s = step(s,'send')
        }
        assert.equal(s.status, confirmations ? 'confirmed' : 'pending')
        for (const name of ['send','review','check']) assert.equal(step(s,name),s)
        assert.deepEqual([s.requests,s.checks,s.confirmations],[requests,checks,confirmations])
        assert.equal(s.totalEUR,subtotal+deliveryEUR)
        runs.push(s)
    }
}
for(const args of [[0,0],[4,0],[1,1],[1.5,4]]) assert.throws(()=>order('accepted','ED',...args),RangeError)
const base = {reference:'ED–054',attempt:1,received:0,ids:[],confirmed:false,receipts:0}
const notice = {reference:'ED–054',attempt:1,id:'EV–001'}
let ledger = base
for (let i=1;i<=100;i++) {
    ledger = deliver(ledger,notice)
    assert.equal(ledger.received,i)
    assert.equal(ledger.receipts,1)
}
assert.equal(deliver(ledger,{...notice,reference:'ED–053'}),ledger)
assert.equal(deliver(ledger,{...notice,attempt:2}),ledger)
assert.equal(deliver(ledger,{...notice,id:'EV–002'}).receipts,1)
const report = {version:2,simulated:true,engineSHA256,runs,repeat:{sent:100,receipts:ledger.receipts}}
for (const lang of ['fr','en']) {
    const file = adjacent('results-'+lang+'.json')
    const scope = lang === 'fr'
        ? 'Modèle en mémoire. Les deux traductions décrivent les mêmes essais. Aucun débit, aucun prestataire, aucun test de lecteur d’écran.'
        : 'In-memory model. Both translations describe the same runs. No charges, payment provider or screen reader tests.'
    const output = JSON.stringify({lang,scope,...report},null,2)+'\n'
    if (process.argv.includes('--write')) writeFileSync(file,output)
    else assert.equal(readFileSync(file,'utf8')===output,true,'Result or source digest changed: '+lang)
}
console.log(runs.length+' baskets verified. 100 notifications, 1 receipt. Two translations. '+engineSHA256)
