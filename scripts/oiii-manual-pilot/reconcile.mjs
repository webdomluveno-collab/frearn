import { pathToFileURL } from 'node:url';
import { readFileSync } from 'node:fs';

const transId = /^[A-Za-z0-9._:-]{1,64}$/;
const participant = /^[A-Za-z0-9._:-]{1,64}$/;
const validStatus = new Set(['credited', 'held', 'reversed']);
function dollars7(n) {
  const scale = 10_000_000n;
  return `${n / scale}.${String(n % scale).padStart(7,'0')}`;
}
function payoutUsdMicro(s) {
  if (typeof s !== 'string' || !/^\d{1,9}(?:\.\d{1,6})?$/.test(s)) return null;
  const [whole, fraction=''] = s.split('.');
  return BigInt(whole)*1_000_000n + BigInt(fraction.padEnd(6,'0'));
}

// Dry-run calculation only. Callbacks are never an input or a source of funds.
export function reconcile({pilotApp, testerIds, dashboardRows, previouslyBooked=[]}) {
  if (typeof pilotApp !== 'string' || !pilotApp || /preview|\bqa\b|\btest\b/i.test(pilotApp)) throw Error('Use a dedicated non-QA pilot placement');
  for (const x of [testerIds,dashboardRows,previouslyBooked]) if (!Array.isArray(x)) throw Error('Expected arrays');
  const testers = new Set(testerIds);
  if (!testers.size || [...testers].some(s => typeof s!=='string' || !participant.test(s) || /^preview_/i.test(s))) throw Error('Use approved non-QA pseudonyms only');
  if (previouslyBooked.some(s => typeof s!=='string' || !transId.test(s))) throw Error('Invalid booking history');
  const booked = new Set(previouslyBooked);
  const known = new Map(), duplicates = new Set();
  for (const row of dashboardRows) {
    if (!row || typeof row !== 'object' || row.app !== pilotApp || typeof row.transId !== 'string' || !transId.test(row.transId)) continue;
    if (known.has(row.transId)) duplicates.add(row.transId);
    else known.set(row.transId, row);
  }
  const results=[];
  for (const [id,r] of known) {
    const m=payoutUsdMicro(r.payoutUsd), testDescription = typeof r.offer==='string' && /(?:\btest\b|\bdebug\b)/i.test(r.offer);
    const blocked=(reason)=>results.push({transaction:id,decision:'blocked',reason});
    if (duplicates.has(id)) blocked('duplicate dashboard ID; reconcile before acting');
    else if (!testers.has(r.user) || r.liveVerified !== true || testDescription || /^preview_/i.test(r.user)) blocked('not independently verified as a live pilot conversion');
    else if (!validStatus.has(r.status) || m===null || m<=0n) blocked('unknown status or payout');
    else if (r.status==='reversed') results.push({transaction:id,decision:booked.has(id)?'review previously booked reversal':'do not credit'});
    else if (r.status==='held') blocked('held by Oiii');
    else if (booked.has(id)) blocked('already booked');
    else results.push({transaction:id,decision:'eligible for manual settlement review',publisherUsd:dollars7(m*10n),freearnUsd:dollars7(m*5n),participantUsd:dollars7(m*5n)});
  }
  return results;
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const input = JSON.parse(readFileSync(0,'utf-8'));
  process.stdout.write(JSON.stringify(reconcile(input),null,2)+'\n');
}
