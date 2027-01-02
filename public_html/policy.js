'use strict';
// HInP 0.2 discussion profile. Only a trusted verifier can supply these facts.
// Never pass untrusted request fields to this function as evidence.
function decideHInP(facts = {}) {
  const {profile, actor, evidence} = facts;
  const result = (decision, reason) => ({decision, reason});
  const no = why => result('deny', why);
  const wait = why => result('review', why);
  if (!['human', 'mixed', 'machine'].includes(profile)) return no('policy');
  if (facts.outbound !== true) return no('outbound');
  if (facts.inbound !== true) return no('inbound');
  if (evidence === 'invalid' || evidence === 'revoked') return no(evidence);
  if (facts.used === true) return no('replay');
  if (facts.matches === false) return no('binding');
  if (actor === 'unknown') return wait('identify');
  if (!['human', 'agent', 'bot', 'crawler', 'service'].includes(actor)) return no('actor');
  if (actor !== 'human' && profile === 'human') return no('human_only');
  if (actor === 'human' && profile === 'machine' && facts.humanAccess !== true) return no('machines_only');
  if (actor !== 'human' && profile === 'mixed' && facts.permitted !== true) return no('permission');
  if (evidence === 'expired') return wait('renew');
  if (evidence === 'missing' || evidence === 'stale') return wait('evidence');
  if (evidence !== 'current') return no('invalid');
  if (facts.matches !== true || facts.used !== false) return wait('evidence');
  if (actor === 'human') {
    if (facts.present !== true || facts.direct !== true) return wait('confirm');
    return result('allow', 'direct');
  }
  if (actor === 'agent' && facts.mandate !== true) return no('mandate');
  if (facts.scope !== true) return no('scope');
  return result('allow', 'automation');
}
if (typeof module !== 'undefined') module.exports = decideHInP;
