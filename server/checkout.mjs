import { createHash, createHmac, randomBytes, timingSafeEqual } from 'node:crypto';
import { DatabaseSync } from 'node:sqlite';

export const plan = Object.freeze({ amountMinor: 7000, currency: 'USD', durationDays: 30 });
const REF = /^[a-f0-9]{30}$/;
const SAFE_CKO_ID = /^pay_[a-z0-9]{26}$/;
const SAFE_NP_ID = /^[1-9]\d{0,28}$/;
const TOKEN = /^[A-Za-z0-9_-]{43}$/;
const USDT_NETWORKS = new Set(['usdttrc20', 'usdterc20', 'usdtbsc', 'usdtsol', 'usdtmatic', 'usdtton']);
const error = (status, message) => Object.assign(new Error(message), {status});
const hash = value => createHash('sha256').update(value).digest('hex');
const eq = (a,b) => typeof a === 'string' && typeof b === 'string' && Buffer.byteLength(a) === Buffer.byteLength(b) && timingSafeEqual(Buffer.from(a),Buffer.from(b));
const hexSig = (v,n) => typeof v === 'string' && v.length === n && /^[a-f0-9]+$/i.test(v);
const allowedHeaders = {'Cache-Control':'no-store','Content-Type':'application/json; charset=utf-8','X-Content-Type-Options':'nosniff','Referrer-Policy':'no-referrer'};
const j = (body,status=200,headers={}) => new Response(JSON.stringify(body),{status,headers:{...allowedHeaders,...headers}});
const secret = s => typeof s === 'string' && s.trim().length >= 16;
function origin(value) {
  try {
    const u = new URL(value);
    return u.protocol === 'https:' && u.origin === value && !u.username && !u.password ? value : null;
  } catch { return null }
}
function sorted(value) {
  if (Array.isArray(value)) return value.map(sorted);
  if (value && typeof value === 'object') {
    const out = Object.create(null);
    for (const k of Object.keys(value).sort()) out[k] = sorted(value[k]);
    return out;
  }
  return value;
}
export const canonical = body => JSON.stringify(sorted(body));
function decodeJSON(raw) {
  try {
    const parsed=JSON.parse(raw);
    if(!parsed || Array.isArray(parsed) || typeof parsed !== 'object') throw new Error();
    return parsed;
  } catch { throw error(400,'Invalid JSON object'); }
}
async function limitedBody(req,n=64*1024) {
  if (!req.body) throw error(400,'Missing request body');
  const reader=req.body.getReader();
  let bytes=0; const chunks=[];
  for (;;) {
    const {done,value}=await reader.read();
    if(done) break;
    bytes+=value.byteLength;
    if(bytes>n) {await reader.cancel().catch(()=>{}); throw error(413,'Request too large');}
    chunks.push(Buffer.from(value));
  }
  return Buffer.concat(chunks);
}
function safeHostedUrl(value, method) {
  try {
    const u=new URL(value);
    const host=method==='card' ? u.hostname==='pay.sandbox.checkout.com' : ['sandbox.nowpayments.io','account-sandbox.nowpayments.io','pay.sandbox.nowpayments.io'].includes(u.hostname);
    if(u.protocol==='https:' && !u.port && !u.username && !u.password && host) return u.href;
  } catch {}
  throw error(502,'Provider did not return a sandbox checkout link');
}
function minor(value) {
  const m=/^(\d{1,9})(?:\.(\d{1,2}))?$/.exec(String(value));
  return m ? Number(m[1])*100 + Number((m[2]??'').padEnd(2,'0')) : null;
}
function decimal(value) {
  const m=/^(\d{1,18})(?:\.(\d{1,18}))?$/.exec(String(value));
  return m ? BigInt(m[1] + (m[2]??'').padEnd(18,'0')) : null;
}
const currencyIs = (value, code) => typeof value === 'string' && value.toLowerCase() === code.toLowerCase();
function buildConfig(env) {
  const site=origin(env.DREW_SITE_ORIGIN), api=origin(env.DREW_API_ORIGIN);
  const active=env.DREW_PAYMENT_MODE==='sandbox' && site && api;
  const prefix=env.CKO_SANDBOX_PREFIX;
  const channel=env.CKO_SANDBOX_PROCESSING_CHANNEL;
  const card=Boolean(active && /^[a-z0-9-]{2,60}$/.test(prefix??'') && /^pc_[a-z0-9]{26}$/.test(channel??'') && /^sk_sbox_[a-zA-Z0-9_-]{12,}$/.test(env.CKO_SANDBOX_SECRET??'') && secret(env.CKO_SANDBOX_WEBHOOK_SECRET));
  const cryptoApi=env.NOWPAYMENTS_SANDBOX_ORIGIN;
  const network=env.NOWPAYMENTS_SANDBOX_NETWORK;
  const usdt=Boolean(active && ['https://api-sandbox.nowpayments.io','https://api.sandbox.nowpayments.io'].includes(cryptoApi) && USDT_NETWORKS.has(network) && secret(env.NOWPAYMENTS_SANDBOX_API_KEY) && secret(env.NOWPAYMENTS_SANDBOX_IPN_SECRET));
  return {site,api,card,usdt,prefix,channel,cryptoApi,network,env};
}
function store(path) {
  const db = new DatabaseSync(path);
  db.exec(`PRAGMA foreign_keys=ON; PRAGMA busy_timeout=3000; PRAGMA journal_mode=WAL;
    CREATE TABLE IF NOT EXISTS orders (
      id TEXT PRIMARY KEY, token_hash TEXT NOT NULL, mode TEXT NOT NULL CHECK(mode='sandbox'),
      method TEXT NOT NULL CHECK(method IN ('card','usdt')),
      amount_minor INTEGER NOT NULL, currency TEXT NOT NULL,
      status TEXT NOT NULL, created_at INTEGER NOT NULL,
      session TEXT, checkout_url TEXT, payment_id TEXT, entitlement_expiry INTEGER,
      UNIQUE(method,payment_id)
    );
    CREATE TABLE IF NOT EXISTS events (
      provider TEXT NOT NULL, id TEXT NOT NULL, order_id TEXT NOT NULL,
      handled_at INTEGER NOT NULL, PRIMARY KEY(provider,id),
      FOREIGN KEY(order_id) REFERENCES orders(id)
    );`);
  return db;
}

export function createCheckout({env=process.env, dbPath=env.DREW_CHECKOUT_DB??':memory:', fetcher=globalThis.fetch, now=Date.now, logger=console}={}) {
  const cfg=buildConfig(env);
  if((cfg.card || cfg.usdt) && dbPath === ':memory:' && env.DREW_TEST_MEMORY !== '1') {
    throw Error('A durable DREW_CHECKOUT_DB is required for sandbox payments');
  }
  const db=store(dbPath);
  const take=id=>db.prepare('SELECT * FROM orders WHERE id=?').get(id);
  const methods={card:cfg.card,usdt:cfg.usdt};
  const quotas=new Map();
  function rate(ip) {
    const t=now();
    if(quotas.size>2048) for(const [k,v] of quotas) if(v.until<=t) quotas.delete(k);
    if(quotas.size>4096 && !quotas.has(ip)) throw error(429,'Too many requests');
    const old=quotas.get(ip);
    if(!old || old.until<=t) quotas.set(ip,{count:1,until:t+60_000});
    else if(++old.count>8) throw error(429,'Too many checkout attempts; try later');
  }
  const ckoRoot = cfg.card ? `https://${cfg.prefix}.api.sandbox.checkout.com` : null;
  function apiPath(method,path){
    return method==='card' ? ckoRoot+path : cfg.cryptoApi+'/v1'+path;
  }
  async function provider(method,path,body) {
    let resp;
    try {
      resp=await fetcher(apiPath(method,path), {
        method:body?'POST':'GET', redirect:'error', signal:AbortSignal.timeout(10000),
        headers:{Accept:'application/json', ...(body?{'Content-Type':'application/json'}:{}),
          ...(method==='card' ? {Authorization:'Bearer '+env.CKO_SANDBOX_SECRET} : {'x-api-key':env.NOWPAYMENTS_SANDBOX_API_KEY})},
        ...(body?{body:JSON.stringify(body)}:{})
      });
    } catch {throw error(502,'Sandbox provider request failed');}
    if(!resp.ok) throw error(502,'Sandbox provider did not accept the request');
    try {return await resp.json()} catch {throw error(502,'Unreadable sandbox response')}
  }
  async function createOrder(input,ip) {
    const {method,email,country}=input;
    if(typeof method!=='string' || !Object.hasOwn(methods,method)) throw error(400,'Choose card or USDT');
    if(!methods[method]) throw error(503,'This sandbox payment method is not enabled');
    if(typeof email!=='string' || email.length>254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) throw error(400,'Enter a valid test email');
    if(method==='card' && (typeof country!=='string'||!/^[A-Z]{2}$/.test(country))) throw error(400,'Enter a two-letter billing country');
    rate(ip);
    const id=randomBytes(15).toString('hex'), statusToken=randomBytes(32).toString('base64url');
    db.prepare("INSERT INTO orders(id,token_hash,mode,method,amount_minor,currency,status,created_at) VALUES(?,?,'sandbox',?,?,?,'creating',?)").run(id,hash(statusToken),method,plan.amountMinor,plan.currency,now());
    const back=cfg.site+'/?checkoutReturn=1';
    let response, link, session;
    try {
      if(method==='card') {
        response=await provider(method,'/hosted-payments',{amount:plan.amountMinor,currency:plan.currency,
          description:'Drew FX Signal Room — sandbox only',reference:id,customer:{email},billing:{address:{country}},
          processing_channel_id:cfg.channel,payment_type:'Regular',capture:true,allow_payment_methods:['card'],
          success_url:back,cancel_url:back,failure_url:back,metadata:{drew_order_id:id,drew_mode:'sandbox'}});
        session=response?.id; link=safeHostedUrl(response?._links?.redirect?.href,method);
        if(typeof session!=='string' || !/^hpp_[a-z0-9]+$/i.test(session) || response.reference!==id) throw error(502,'Invalid sandbox session');
      } else {
        response=await provider(method,'/invoice',{price_amount:plan.amountMinor/100,
          price_currency:plan.currency.toLowerCase(),pay_currency:cfg.network,order_id:id,
          order_description:'Drew FX Signal Room — sandbox only',ipn_callback_url:cfg.api+'/api/webhooks/nowpayments',
          success_url:back,cancel_url:back});
        session=String(response?.id??''); link=safeHostedUrl(response?.invoice_url,method);
        if(!SAFE_NP_ID.test(session) || response.order_id!==id) throw error(502,'Invalid sandbox invoice');
      }
      db.prepare("UPDATE orders SET session=?,checkout_url=?,status='pending' WHERE id=? AND status='creating'").run(session,link,id);
    } catch (e) {
      db.prepare("UPDATE orders SET status='init_failed' WHERE id=? AND status='creating'").run(id);
      throw e;
    }
    return {id,status:'pending',statusToken,checkoutUrl:link};
  }
  function record(order, eventId, paymentId, next) {
    db.exec('BEGIN IMMEDIATE');
    try {
      const fresh=take(order.id);
      if (!fresh || fresh.mode!=='sandbox' || !fresh.session) throw error(409,'Order not ready');
      if (fresh.payment_id && fresh.payment_id!==paymentId) throw error(409,'Order already bound to another payment');
      if (db.prepare('SELECT id FROM orders WHERE method=? AND payment_id=? AND id<>?').get(order.method,paymentId,order.id)) throw error(409,'Payment linked to another order');
      const exists=db.prepare('INSERT OR IGNORE INTO events (provider,id,order_id,handled_at) VALUES (?,?,?,?)').run(order.method,eventId,order.id,now());
      if(exists.changes && fresh.status!=='paid') {
        if(next==='paid') db.prepare("UPDATE orders SET status='paid',payment_id=?,entitlement_expiry=? WHERE id=?").run(paymentId,now()+plan.durationDays*86_400_000,order.id);
        else if(next==='pending' && fresh.status==='pending') {} // do not bind an unfinished attempt
        else if(next==='failed' && fresh.status==='pending') db.prepare("UPDATE orders SET status='failed' WHERE id=?").run(order.id);
      }
      db.exec('COMMIT');
    } catch(e) {db.exec('ROLLBACK');throw e}
  }
  async function cardWebhook(req,raw) {
    const sig=req.headers.get('cko-signature');
    if(!hexSig(sig,64)||!eq(createHmac('sha256',env.CKO_SANDBOX_WEBHOOK_SECRET).update(raw).digest('hex'),sig.toLowerCase())) throw error(401,'Invalid signature');
    const event=decodeJSON(raw);
    if(event.type!=='payment_captured') return {ok:true,ignored:true};
    const {reference,id:paymentId,amount,currency}=event.data??{};
    if(!REF.test(reference??'')||!SAFE_CKO_ID.test(paymentId??'')||!/^evt_[a-z0-9]{26}$/.test(event.id??'')) throw error(400,'Invalid capture identifiers');
    const order=take(reference);
    if(!order || order.method!=='card' || order.mode!=='sandbox') return {ok:true,ignored:true};
    if(!order.session) throw error(409,'Order not ready');
    if(amount!==order.amount_minor || !currencyIs(currency,order.currency)) throw error(409,'Captured amount does not match the order');
    if(db.prepare('SELECT 1 FROM events WHERE provider=? AND id=?').get('card',event.id)) return {ok:true,duplicate:true};
    const payment=await provider('card','/payments/'+paymentId);
    const meta=payment?.metadata;
    if(payment?.id!==paymentId||payment.reference!==order.id||meta?.drew_mode!=='sandbox'||meta?.drew_order_id!==order.id||
      payment.status!=='Captured'||payment.amount!==order.amount_minor||payment.balances?.total_captured!==order.amount_minor||!currencyIs(payment.currency,order.currency))
      throw error(409,'Payment could not be reconciled');
    record(order,event.id,paymentId,'paid');
    return {ok:true};
  }
  async function cryptoWebhook(req,raw) {
    const event=decodeJSON(raw);
    const sig=req.headers.get('x-nowpayments-sig');
    if(!hexSig(sig,128)||!eq(createHmac('sha512',env.NOWPAYMENTS_SANDBOX_IPN_SECRET).update(canonical(event)).digest('hex'),sig.toLowerCase())) throw error(401,'Invalid signature');
    const id=String(event.payment_id??'');
    if(!REF.test(event.order_id??'') || !SAFE_NP_ID.test(id)) throw error(400,'Invalid IPN identifiers');
    const order=take(event.order_id);
    if(!order || order.method!=='usdt' || order.mode!=='sandbox') return {ok:true,ignored:true};
    if(!order.session) throw error(409,'Order not ready');
    if(event.payment_status!=='finished') return {ok:true,ignored:true};
    const eventId=id+':finished';
    if(db.prepare('SELECT 1 FROM events WHERE provider=? AND id=?').get('usdt',eventId)) return {ok:true,duplicate:true};
    const payment=await provider('usdt','/payment/'+id);
    const paid=decimal(payment?.actually_paid), expected=decimal(payment?.pay_amount);
    if(String(event.invoice_id??'')!==order.session || minor(event.price_amount)!==order.amount_minor ||
      !currencyIs(event.price_currency,order.currency)||event.pay_currency!==cfg.network||
      String(payment?.payment_id??'')!==id||payment.order_id!==order.id||String(payment.invoice_id??'')!==order.session||
      payment.payment_status!=='finished'||minor(payment.price_amount)!==order.amount_minor||!currencyIs(payment.price_currency,order.currency)||
      payment.pay_currency!==cfg.network||paid===null||expected===null||expected<=0n||paid<expected)
      throw error(409,'Crypto payment could not be reconciled');
    record(order,eventId,id,'paid');
    return {ok:true};
  }
  async function handle(req,{ip='unknown'}={}) {
    const path=new URL(req.url).pathname;
    const clientOrigin=req.headers.get('origin');
    const cors=clientOrigin && clientOrigin===cfg.site ? {
      'Access-Control-Allow-Origin':clientOrigin,Vary:'Origin',
      'Access-Control-Allow-Methods':'GET,POST,OPTIONS','Access-Control-Allow-Headers':'Authorization,Content-Type'
    }:{};
    try {
      if(req.method==='OPTIONS') {
        if(!cors['Access-Control-Allow-Origin']) return j({error:'Origin not allowed'},403);
        return new Response(null,{status:204,headers:{...allowedHeaders,...cors}});
      }
      if(path==='/api/payment-config' && req.method==='GET') return j({mode:'sandbox',methods,plan},200,cors);
      if(path==='/api/orders'&&req.method==='POST') {
        if(!cors['Access-Control-Allow-Origin']) throw error(403,'Origin not allowed');
        if(!req.headers.get('content-type')?.startsWith('application/json')) throw error(415,'Expected application/json');
        return j(await createOrder(decodeJSON(await limitedBody(req,4096)),ip),201,cors);
      }
      const match=/^\/api\/orders\/([a-f0-9]{30})$/.exec(path);
      if(match && req.method==='GET') {
        const token=/^Bearer (\S+)$/.exec(req.headers.get('authorization')??'')?.[1];
        const o=take(match[1]);
        if(!o||!token||!TOKEN.test(token)||!eq(hash(token),o.token_hash)) throw error(404,'Order not found');
        return j({id:o.id,status:o.status,method:o.method,entitlementExpiresAt:o.entitlement_expiry?new Date(o.entitlement_expiry).toISOString():null},200,cors);
      }
      if(req.method==='POST' && path==='/api/webhooks/checkout' && methods.card) return j(await cardWebhook(req,await limitedBody(req)));
      if(req.method==='POST' && path==='/api/webhooks/nowpayments' && methods.usdt) return j(await cryptoWebhook(req,await limitedBody(req)));
      return j({error:'Not found'},404,cors);
    } catch(e) {
      if(!e.status) logger.error?.('Checkout handler failed unexpectedly');
      return j({error:e.status?e.message:'Checkout unavailable'},e.status??500,cors);
    }
  }
  return {handle,close:()=>db.close()};
}
