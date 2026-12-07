import test from 'node:test';
import assert from 'node:assert/strict';
import {reconcile} from './reconcile.mjs';

const r={app:'Freearn Pilot',user:'fd_01',transId:'OF-200',status:'credited',payoutUsd:'0.101001',offer:'Verified survey',liveVerified:true};
const x={pilotApp:r.app,testerIds:[r.user],dashboardRows:[r]};
const one=(changes={}, overrides={})=>reconcile({...x,dashboardRows:[{...r,...changes}],...overrides})[0];
test('exactly splits independently verified payout 50/50 without rounding up',()=>{
  let v=one();
  assert.equal(v.publisherUsd,'0.1010010');
  assert.equal(v.freearnUsd,'0.0505005');
  assert.equal(v.participantUsd,v.freearnUsd);
});
test('refuses held, synthetic, unverified, incorrect amount and nonpilot data',()=>{
  for (const row of [{status:'held'},{offer:'oiii test offer'},{liveVerified:false},{payoutUsd:'-1.0'},{payoutUsd:'0.1 USD'},{payoutUsd:'0.0000000'},{user:'not_allowed'}]) assert.equal(one(row).decision,'blocked');
  assert.equal(one({app:'Other App'}),undefined);
  assert.throws(()=>one({}, {testerIds:['preview_0000']}),/non-QA/);
  assert.throws(()=>one({}, {pilotApp:'Freearn QA'}),/non-QA/);
});
test('flags duplicate transactions and already booked IDs',()=>{
  assert.equal(reconcile({...x,dashboardRows:[r,r]})[0].decision,'blocked');
  assert.equal(one({}, {previouslyBooked:[r.transId]}).reason,'already booked');
});
test('reversed items are never credited; booked reversals need manual review',()=>{
  assert.equal(one({status:'reversed'}).decision,'do not credit');
  assert.equal(one({status:'reversed'}, {previouslyBooked:[r.transId]}).decision,'review previously booked reversal');
});
