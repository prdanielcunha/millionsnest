import type { Firestore, Transaction, Query } from 'firebase-admin/firestore';
import type { UsageReadDependencies } from './connectUsageReadHandler.ts';
import type { UsageScope } from './connectUsageSnapshot.ts';
import { assertLotConservation, type AccountedLot } from './connectWalletAccounting.ts';

type ReadPort = UsageReadDependencies['readAuthorizedLots'];
type Input = Parameters<ReadPort>[0];
type Decision = {kind:'denied'} | {
  kind:'authorized';uid:string;selection:Input['selection'];scope:UsageScope;
  validUntilMs:number;
  // Built by the canonical server resolver, never from a client path.
  // Must select ALL relevant lot documents in this wallet, including future lots.
  lotsQuery:Query;
};
type AuthorityResolver = (tx:Transaction,input:Input)=>Promise<Decision>;
const id=(v:unknown):v is string=>typeof v==='string'&&/^[A-Za-z0-9_-]{1,128}$/.test(v);

/** Firestore read adapter for the candidate Hub balance handler.
 * The resolver must read fresh canonical grants, holder/domain membership and
 * contract eligibility using this transaction, and return a scoped query.
 * No default collections or authorization rules: no live composition yet.
 * Do not perform external calls or writes in the transaction callback.
 */
export function createConnectUsageFirestoreRead(db:Firestore,resolve:AuthorityResolver):ReadPort {
  return async input=>{
    if(!Number.isSafeInteger(input.maxLots)||input.maxLots<1||input.maxLots>500||
      !Number.isSafeInteger(input.nowMs)||input.nowMs<0)throw Error('USAGE_READ_POLICY');
    return db.runTransaction(async tx=>{
      const decision=await resolve(tx,input);
      if(decision.kind==='denied')return {kind:'denied'} as const;
      if(decision.kind!=='authorized'||decision.uid!==input.uid||
        decision.selection.appId!==input.selection.appId||
        decision.selection.holder.kind!==input.selection.holder.kind||
        decision.selection.holder.ref!==input.selection.holder.ref||
        !id(decision.scope.walletId)||!id(decision.scope.actorRef)||
        decision.scope.appId!==input.selection.appId||
        !Number.isSafeInteger(decision.validUntilMs)||decision.validUntilMs<=input.nowMs)
        throw Error('USAGE_READ_AUTHORITY_MISMATCH');
      // A sentinel beyond the bound must fail closed, not silently truncate.
      const docs=await tx.get(decision.lotsQuery.limit(input.maxLots+1));
      if(docs.size>input.maxLots)throw Error('USAGE_READ_LOT_LIMIT');
      const lots:AccountedLot[]=docs.docs.map(doc=>{
        const lot=doc.data() as AccountedLot;
        assertLotConservation(lot);
        if(doc.id!==lot.id||lot.walletId!==decision.scope.walletId)throw Error('USAGE_READ_LOT_SCOPE');
        return lot;
      });
      return {kind:'authorized',scope:decision.scope,lots,complete:true,validUntilMs:decision.validUntilMs} as const;
    });
  };
}
