/** Hub #522 candidate, pure technical-cost budget accounting.
 * Money unit: integer micro-BRL (1 BRL = 1,000,000). No default rate or limit.
 * No auth, IO, commercial credit debit, provider authorization or live configuration.
 * The server derives required budget keys and approved ceilings; never trust the model/client.
 * Every applicable scope is charged for the same operation, not summed as revenue or cost.
 */
export type BudgetScope = 'platform' | 'number' | 'app' | 'contract' | 'user' | 'resource';
export type BudgetCounter = Readonly<{
  key:string; scope:BudgetScope; periodId:string; currency:'BRL'; unit:'micro-BRL';
  limit:number; reserved:number; incurred:number;
}>;
export type BudgetHold = Readonly<{key:string; scope:BudgetScope; periodId:string; ceiling:number}>;
export type CostEstimate = {known:true; ceiling:number} | {known:false};
export type CostOutcome = {known:true; incurred:number} | {known:false};
const scopes: readonly BudgetScope[]=['platform','number','app','contract','user','resource'];
const id=(x:unknown):x is string=>typeof x==='string'&&/^[A-Za-z0-9_-]{1,160}$/.test(x);
const uint=(x:unknown):x is number=>typeof x==='number'&&Number.isSafeInteger(x)&&x>=0;
function fail(code:string):never {throw new Error(code);}
function add(a:number,b:number) {const v=a+b;if(!uint(v))fail('BUDGET_OVERFLOW');return v;}
function validate(c:BudgetCounter) {
  if(!c||!id(c.key)||!scopes.includes(c.scope)||!id(c.periodId)||c.currency!=='BRL'||c.unit!=='micro-BRL'||
     !uint(c.limit)||!uint(c.reserved)||!uint(c.incurred))fail('BUDGET_INVALID_COUNTER');
  add(c.reserved,c.incurred);
}
function index(input:readonly BudgetCounter[]) {
  if(!Array.isArray(input))fail('BUDGET_INVALID_COUNTERS');
  const map=new Map<string,BudgetCounter>();
  for(const c of input){validate(c);if(map.has(c.key))fail('BUDGET_DUPLICATE_COUNTER');map.set(c.key,c);}
  return map;
}
/** Reserve one known cost ceiling against every required budget, all or nothing.
 * Caller must derive exact keys and required scopes for the authorized task and window.
 * Each scope is mandatory except 'number', which applies only to WhatsApp.
 * Resource-specific cost decomposition is not supported in this first candidate;
 * use one task/one resource category, not a combined media plan.
 */
export function reserveCostBudget(input:{channel:'whatsapp'|'inapp';counters:readonly BudgetCounter[];requiredKeys:readonly string[];estimate:CostEstimate;allowPositiveCost:boolean}):{counters:BudgetCounter[];holds:BudgetHold[]} {
  if(!input||!['whatsapp','inapp'].includes(input.channel)||typeof input.allowPositiveCost!=='boolean'||
     !Array.isArray(input.requiredKeys)||input.requiredKeys.length===0)fail('BUDGET_INVALID_POLICY');
  const {estimate}=input;
  if(!estimate||estimate.known!==true||!uint(estimate.ceiling))fail('BUDGET_COST_UNKNOWN');
  if(estimate.ceiling>0&&!input.allowPositiveCost)fail('BUDGET_POSITIVE_COST_DISABLED');
  const map=index(input.counters);
  const keys=new Set<string>();const requiredScopes=new Set<BudgetScope>();const holds:BudgetHold[]=[];
  for(const key of input.requiredKeys as readonly string[]){
    if(!id(key)||keys.has(key))fail('BUDGET_INVALID_KEYS');
    keys.add(key);const c=map.get(key);if(!c)fail('BUDGET_MISSING_COUNTER');
    requiredScopes.add(c.scope);
    if(add(add(c.reserved,c.incurred),estimate.ceiling)>c.limit)fail('BUDGET_LIMIT_EXCEEDED');
    holds.push({key,scope:c.scope,periodId:c.periodId,ceiling:estimate.ceiling});
    map.set(key,{...c,reserved:add(c.reserved,estimate.ceiling)});
  }
  for(const scope of scopes){
    if(scope==='number'&&input.channel==='inapp'){if(requiredScopes.has(scope))fail('BUDGET_WRONG_CHANNEL');continue;}
    if(!requiredScopes.has(scope))fail('BUDGET_MISSING_SCOPE');
  }
  return {counters:[...map.values()],holds};
}
/** Apply exactly once within the reservation settlement transaction.
 * Unknown costs keep all holds. Actual overrun is recorded, not hidden or clamped;
 * subsequent reserves fail on exceeded counters. A previous period remains identified.
 * Even a definitive failed dispatch may incur processing cost.
 */
export function settleCostBudget(input:{counters:readonly BudgetCounter[];holds:readonly BudgetHold[];outcome:CostOutcome}):{counters:BudgetCounter[];pending:boolean;overrunKeys:string[]} {
  if(!input||!Array.isArray(input.holds)||!input.holds.length||!input.outcome||
     typeof input.outcome.known!=='boolean')fail('BUDGET_INVALID_SETTLEMENT');
  const map=index(input.counters),seen=new Set<string>(),overrunKeys:string[]=[];
  const outcome=input.outcome;
  if(outcome.known&&!uint(outcome.incurred))fail('BUDGET_INVALID_COST');
  let commonCeiling:number|undefined;
  for(const h of input.holds as readonly BudgetHold[]){
    if(!h||!id(h.key)||seen.has(h.key)||!uint(h.ceiling)||!id(h.periodId)||!scopes.includes(h.scope))fail('BUDGET_INVALID_HOLD');
    seen.add(h.key);
    if(commonCeiling===undefined)commonCeiling=h.ceiling;
    if(h.ceiling!==commonCeiling)fail('BUDGET_INVALID_HOLD');
    const c=map.get(h.key);
    if(!c||c.periodId!==h.periodId||c.scope!==h.scope||c.reserved<h.ceiling)fail('BUDGET_HOLD_CONFLICT');
    if(!outcome.known)continue;
    const next={...c,reserved:c.reserved-h.ceiling,incurred:add(c.incurred,outcome.incurred)};
    if(outcome.incurred>h.ceiling||add(next.reserved,next.incurred)>next.limit)overrunKeys.push(h.key);
    map.set(h.key,next);
  }
  return {counters:[...map.values()],pending:!outcome.known,overrunKeys};
}
