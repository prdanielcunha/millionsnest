// Hub-owned commercial services catalog. Subscription checkout remains with Stripe.
export type Item={id:string;name:string;priceInCents:number;active:boolean;maxPriceInCents?:number};
export type Product=Item&{description:string;type:'service';billing:'quote';interval:'one_time';featured:boolean;previousPriceInCents?:number;previousScope?:string};
export type CommercialCatalog={schemaVersion:1;appId:'lumevia';version:string;revision:number;currency:'BRL';brand:string;products:Product[];extras:Item[];policy:{depositPercent:number;approvalBalancePercent:number;minorRevisionRounds:number;ownErrorsFree:boolean;urgentSurchargePercent:number;finalQuoteRequired:true}};
export const INITIAL_CATALOG:CommercialCatalog={
  "schemaVersion": 1,
  "appId": "lumevia",
  "version": "2026-12-11.1",
  "currency": "BRL",
  "brand": "Lumévia Studio",
  "products": [
    {
      "id": "digital",
      "name": "Digital",
      "description": "Arte personalizada e botões; sem filme ou revelação.",
      "type": "service",
      "billing": "quote",
      "interval": "one_time",
      "priceInCents": 2990,
      "previousPriceInCents": 3990,
      "active": true,
      "featured": false
    },
    {
      "id": "magic",
      "name": "Magic",
      "description": "Arte, efeito de revelação disponível, música e menu; sem filme.",
      "type": "service",
      "billing": "quote",
      "interval": "one_time",
      "priceInCents": 4490,
      "previousPriceInCents": 7990,
      "active": true,
      "featured": false
    },
    {
      "id": "cinema",
      "name": "Cinema",
      "description": "Modelo de catálogo adaptado, até 20 s, trilha, edição e MP4.",
      "type": "service",
      "billing": "quote",
      "interval": "one_time",
      "priceInCents": 5990,
      "previousPriceInCents": 11990,
      "previousScope": "até 30 s",
      "active": true,
      "featured": true
    },
    {
      "id": "cinema-experience",
      "name": "Cinema Experience",
      "description": "Modelo de catálogo adaptado, até 30 s, transição, efeito existente, link e menu conforme escopo.",
      "type": "service",
      "billing": "quote",
      "interval": "one_time",
      "priceInCents": 9990,
      "previousPriceInCents": 17990,
      "previousScope": "até 40 s",
      "active": true,
      "featured": true
    },
    {
      "id": "signature",
      "name": "Signature",
      "description": "Roteiro, personagens, cenários e falas do zero; MP4; orçamento conforme complexidade.",
      "type": "service",
      "billing": "quote",
      "interval": "one_time",
      "priceInCents": 14990,
      "previousPriceInCents": 24990,
      "active": true,
      "featured": false
    },
    {
      "id": "signature-experience",
      "name": "Signature Experience",
      "description": "Filme original, interação sob medida, link, menu e minivídeo; orçamento conforme complexidade.",
      "type": "service",
      "billing": "quote",
      "interval": "one_time",
      "priceInCents": 18990,
      "previousPriceInCents": 34990,
      "active": true,
      "featured": false
    }
  ],
  "extras": [
    {
      "id": "additional-scene",
      "name": "Cena adicional",
      "priceInCents": 2990,
      "active": true
    },
    {
      "id": "mascot",
      "name": "Mascote personalizado",
      "priceInCents": 3990,
      "active": true
    },
    {
      "id": "save-the-date",
      "name": "Save the date animado",
      "priceInCents": 1990,
      "active": true
    },
    {
      "id": "animated-reminder",
      "name": "Lembrete animado",
      "priceInCents": 1990,
      "active": true
    },
    {
      "id": "thank-you-video",
      "name": "Vídeo de agradecimento",
      "priceInCents": 2990,
      "active": true
    },
    {
      "id": "screen-opening",
      "name": "Abertura para telão",
      "priceInCents": 7990,
      "maxPriceInCents": 24990,
      "active": true
    },
    {
      "id": "retrospective",
      "name": "Retrospectiva",
      "priceInCents": 8990,
      "maxPriceInCents": 29990,
      "active": true
    },
    {
      "id": "visual-identity",
      "name": "Identidade visual",
      "priceInCents": 11990,
      "maxPriceInCents": 29990,
      "active": true
    },
    {
      "id": "full-digital-experience",
      "name": "Experiência digital completa",
      "priceInCents": 24990,
      "maxPriceInCents": 69990,
      "active": true
    },
    {
      "id": "additional-revision",
      "name": "Ajuste adicional após aprovação",
      "priceInCents": 1990,
      "active": true
    },
    {
      "id": "exclusive-effect",
      "name": "Novo efeito exclusivo",
      "priceInCents": 9990,
      "active": true
    },
    {
      "id": "digital-reminder",
      "name": "Lembrete digital",
      "priceInCents": 990,
      "active": true
    }
  ],
  "policy": {
    "depositPercent": 50,
    "approvalBalancePercent": 50,
    "minorRevisionRounds": 1,
    "ownErrorsFree": true,
    "urgentSurchargePercent": 30,
    "finalQuoteRequired": true
  },
  "revision": 1
};
export class CatalogError extends Error { constructor(public status:number,message:string){super(message)} }
const fail=(message:string):never=>{throw new CatalogError(400,message)};
const integer=(v:unknown,min:number,max:number):number=>{if(typeof v!=='number'||!Number.isSafeInteger(v)||v<min||v>max)fail('Valor numérico inválido.');return v as number};
const str=(v:unknown,max:number):string=>{if(typeof v!=='string'||!v.trim()||v.length>max||/[\u0000-\u001f\u007f]/.test(v))fail('Texto inválido.');return (v as string).trim()};
const bool=(v:unknown):boolean=>{if(typeof v!=='boolean')fail('Disponibilidade inválida.');return v as boolean};
function item(v:any):Item {const id=str(v?.id,64);if(!/^[a-z0-9][a-z0-9-]*$/.test(id))fail('Identificador inválido.');const p:Item={id,name:str(v.name,90),priceInCents:integer(v.priceInCents,1,100000000),active:bool(v.active)};if(v.maxPriceInCents!==undefined&&v.maxPriceInCents!==null)p.maxPriceInCents=integer(v.maxPriceInCents,p.priceInCents,100000000);return p}
function product(v:any):Product {const p:Product={...item(v),description:str(v.description,600),type:'service',billing:'quote',interval:'one_time',featured:bool(v.featured)};if(v.previousPriceInCents!==undefined){const old=integer(v.previousPriceInCents,p.priceInCents+1,100000000);p.previousPriceInCents=old;if(v.previousScope!==undefined)p.previousScope=str(v.previousScope,150)}return p}
function policy(v:any):CommercialCatalog['policy']{const depositPercent=integer(v?.depositPercent,0,100);const approvalBalancePercent=integer(v?.approvalBalancePercent,0,100);if(depositPercent+approvalBalancePercent!==100)fail('Os percentuais devem somar 100%.');return {depositPercent,approvalBalancePercent,minorRevisionRounds:integer(v.minorRevisionRounds,0,20),ownErrorsFree:bool(v.ownErrorsFree),urgentSurchargePercent:integer(v.urgentSurchargePercent,0,200),finalQuoteRequired:true}}
export function parseCatalog(v:any):CommercialCatalog {if(v?.appId!=='lumevia'||v.schemaVersion!==1||v.currency!=='BRL'||!Array.isArray(v.products)||!Array.isArray(v.extras)||v.products.length>60||v.extras.length>60)fail('Catálogo inválido.');const version=str(v.version,32);if(!/^\d{4}-\d{2}-\d{2}\.\d+$/.test(version))fail('Versão inválida.');const products=v.products.map(product) as Product[],extras=v.extras.map(item) as Item[];const ids=[...products,...extras].map(p=>p.id);if(new Set(ids).size!==ids.length)fail('Identificadores duplicados.');return {schemaVersion:1,appId:'lumevia',brand:'Lumévia Studio',currency:'BRL',version,revision:integer(v.revision,1,100000000),products,extras,policy:policy(v.policy)}}
export function publicCatalog(c:CommercialCatalog):CommercialCatalog {const d=parseCatalog(c);return {...d,products:d.products.filter(p=>p.active),extras:d.extras.filter(p=>p.active)}}
export function nextCatalog(current:CommercialCatalog,input:any,now=new Date()):CommercialCatalog {
 if(input?.expectedRevision!==current.revision)throw new CatalogError(409,'O catálogo foi alterado. Recarregue antes de publicar.');
 if(!Array.isArray(input.products)||!Array.isArray(input.extras))fail('Produtos e adicionais obrigatórios.');
 // Historic IDs may be deactivated but never removed/reused or moved between types.
 for(const key of ['products','extras'] as const){for(const old of current[key]){if(!input[key].some((p:any)=>p?.id===old.id))fail('Desative itens antigos em vez de removê-los.');}}
 const products=input.products.map((raw:any)=>{const p=product({...raw,previousPriceInCents:undefined,previousScope:undefined});const old=current.products.find(x=>x.id===p.id);
 if(old&&p.name===old.name&&p.description===old.description){if(p.priceInCents<old.priceInCents)p.previousPriceInCents=old.priceInCents;else if(p.priceInCents===old.priceInCents&&old.previousPriceInCents){p.previousPriceInCents=old.previousPriceInCents;if(old.previousScope)p.previousScope=old.previousScope;}}
 return p});
 const revision=current.revision+1;
 return parseCatalog({...current,products,extras:input.extras,policy:input.policy,revision,version:now.toISOString().slice(0,10)+'.'+revision});
}
