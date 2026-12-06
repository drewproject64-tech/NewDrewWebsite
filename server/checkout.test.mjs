import { createHmac } from 'node:crypto';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import test from 'node:test';
import assert from 'node:assert/strict';
import { createCheckout, canonical } from './checkout.mjs';

const site='https://stage.example.com', api='https://payments-stage.example.com';
const id='pay_'+'a'.repeat(26);
const settings={
  DREW_PAYMENT_MODE:'sandbox', DREW_SITE_ORIGIN:site, DREW_API_ORIGIN:api,DREW_TEST_MEMORY:'1',
  CKO_SANDBOX_PREFIX:'testmerchant', CKO_SANDBOX_PROCESSING_CHANNEL:'pc_'+'x'.repeat(26),
  CKO_SANDBOX_SECRET:'sk_sbox_testonlysecretnotreal', CKO_SANDBOX_WEBHOOK_SECRET:'card-test-secret-do-not-use',
  NOWPAYMENTS_SANDBOX_ORIGIN:'https://api-sandbox.nowpayments.io', NOWPAYMENTS_SANDBOX_NETWORK:'usdttrc20',
  NOWPAYMENTS_SANDBOX_API_KEY:'usdt-test-api-key-do-not-use', NOWPAYMENTS_SANDBOX_IPN_SECRET:'usdt-test-ipn-key-do-not-use'
};
function setup(opts={}){
  let card, crypto, override={}, calls=[], clock=Date.parse('2026-12-06T12:00Z');
  const fetcher=async (url,{body,headers})=>{
    calls.push(url);
    if(url.endsWith('/hosted-payments')) {
      assert.match(url,/\.api\.sandbox\.checkout\.com\/hosted-payments$/);
      assert.equal(headers.Authorization,'Bearer '+settings.CKO_SANDBOX_SECRET);
      card=JSON.parse(body);
      assert.deepEqual(card.billing,{address:{country:'GB'}});
      assert.equal(card.amount,7000);
      assert.deepEqual(card.allow_payment_methods,['card']);
      return Response.json({reference:card.reference,id:'hpp_test123',_links:{redirect:{href:override.cardLink??'https://pay.sandbox.checkout.com/page/hpp_test123'}}},{status:201});
    }
    if(url.endsWith('/invoice')) {
      assert.match(url,/sandbox\.nowpayments\.io\/v1\/invoice$/);
      crypto=JSON.parse(body);
      assert.equal(crypto.ipn_callback_url,api+'/api/webhooks/nowpayments');
      assert.equal(crypto.price_amount,70);
      return Response.json({id:'12345',order_id:crypto.order_id,invoice_url:'https://sandbox.nowpayments.io/payment/?iid=12345'});
    }
    if(url.includes('/payments/')) {
      return Response.json({id,reference:card.reference,metadata:card.metadata,status:'Captured',amount:7000,currency:'USD',balances:{total_captured:7000},...override.cardPayment});
    }
    if(url.includes('/payment/')) {
      return Response.json({payment_id:'123456',invoice_id:'12345',order_id:crypto.order_id,payment_status:'finished',price_amount:70,price_currency:'usd',pay_currency:'usdttrc20',pay_amount:'70.03',actually_paid:'70.03',...override.cryptoPayment});
    }
    throw Error('unexpected fixture route');
  };
  let c=createCheckout({env:settings,fetcher,now:()=>clock,...opts});
  function run(method,sub,body,headers={}){
    return c.handle(new Request(api+sub,{method,headers:{...(body?{'Content-Type':'application/json'}:{}),...headers},...(body?{body}:{} )}),{ip:'127.0.0.42'});
  }
  const getConfig=()=>run('GET','/api/payment-config');
  const create=(method,origin=site)=>run('POST','/api/orders',JSON.stringify({method,email:'buyer@example.test',country:'GB'}),{Origin:origin});
  const status=(o,token=o.statusToken)=>run('GET','/api/orders/'+o.id,null,{Authorization:'Bearer '+token,Origin:site});
  const cardEvent=(o,data={},bodyMutator=payload=>payload, signingSecret=settings.CKO_SANDBOX_WEBHOOK_SECRET)=>{
    const event={id:'evt_'+'z'.repeat(26),type:'payment_captured',data:{id,reference:o.id,amount:7000,currency:'USD',...data}};
    const payload=JSON.stringify(event);
    return run('POST','/api/webhooks/checkout',bodyMutator(payload),{'cko-signature':createHmac('sha256',signingSecret).update(payload).digest('hex')});
  };
  const cryptoEvent=(o,data={},signingSecret=settings.NOWPAYMENTS_SANDBOX_IPN_SECRET)=>{
    const event={payment_status:'finished',payment_id:'123456',order_id:o.id,price_amount:70,price_currency:'usd',pay_currency:'usdttrc20',invoice_id:'12345',...data};
    return run('POST','/api/webhooks/nowpayments',JSON.stringify(event),{'x-nowpayments-sig':createHmac('sha512',signingSecret).update(canonical(event)).digest('hex')});
  };
  return {create,status,getConfig,cardEvent,cryptoEvent,override,calls,advance(ms){clock+=ms},close:()=>c.close()};
}
test('unconfigured checkout is off and live mode cannot enable it',async()=>{
  for(const env of [{},{...settings,DREW_PAYMENT_MODE:'live'},{...settings,NOWPAYMENTS_SANDBOX_ORIGIN:'https://api.nowpayments.io',CKO_SANDBOX_SECRET:'sk_live_testingneverreal'}]){
    const app=setup({env});
    assert.deepEqual((await (await app.getConfig()).json()).methods,{card:false,usdt:false});
    app.close();
  }
});
test('hosted card flow reconciles signature, amount and sandbox state, and activates once',async()=>{
  const app=setup();
  try{
    assert.deepEqual((await (await app.getConfig()).json()).methods,{card:true,usdt:true});
    assert.equal((await app.create('card','https://evil.example.test')).status,403);
    const started=await app.create('card');
    assert.equal(started.status,201);
    const o=await started.json();
    assert.equal((await app.status(o,'a'.repeat(43))).status,404);
    assert.equal((await (await app.status(o)).json()).status,'pending');
    assert.equal((await app.cardEvent(o,{},p=>p+' ')).status,401);
    assert.equal((await app.cardEvent(o,{amount:6999})).status,409);
    app.override.cardPayment={status:'Authorized'};
    assert.equal((await app.cardEvent(o)).status,409);
    app.override.cardPayment={metadata:{drew_order_id:o.id,drew_mode:'live'}};
    assert.equal((await app.cardEvent(o)).status,409);
    app.override.cardPayment={};
    assert.equal((await app.cardEvent(o)).status,200);
    const paid=await (await app.status(o)).json();
    assert.equal(paid.status,'paid');
    assert.equal(paid.entitlementExpiresAt,'2027-01-05T12:00:00.000Z');
    app.advance(2000);
    const before=app.calls.length;
    assert.equal((await (await app.cardEvent(o)).json()).duplicate,true);
    assert.equal(app.calls.length,before);
    assert.deepEqual(await (await app.status(o)).json(),paid);
  }finally{app.close()}
});
test('sandbox-only redirects are enforced',async()=>{
  const app=setup();
  try{
    app.override.cardLink='https://pay.checkout.com/page/wrongEnvironment';
    assert.equal((await app.create('card')).status,502);
  }finally{app.close()}
});
test('USDT verifies full amount, network, reference, invoice linkage and final status',async()=>{
  const app=setup();
  try{
    const started=await app.create('usdt'); assert.equal(started.status,201);
    const o=await started.json();
    assert.equal((await app.cryptoEvent(o,{payment_status:'confirmed'})).status,200);
    assert.equal((await app.cryptoEvent(o,{},'different-webhook-signing-secret')).status,401);
    assert.equal((await app.cryptoEvent(o,{invoice_id:'99999'})).status,409);
    app.override.cryptoPayment={actually_paid:69.999};
    assert.equal((await app.cryptoEvent(o)).status,409);
    app.override.cryptoPayment={pay_currency:'usdtbsc'};
    assert.equal((await app.cryptoEvent(o)).status,409);
    app.override.cryptoPayment={order_id:'a'.repeat(30)};
    assert.equal((await app.cryptoEvent(o)).status,409);
    app.override.cryptoPayment={};
    assert.equal((await app.cryptoEvent(o)).status,200);
    assert.equal((await (await app.status(o)).json()).status,'paid');
    assert.equal((await (await app.cryptoEvent(o)).json()).duplicate,true);
  }finally{app.close()}
});
test('orders and entitlement survive service restart with durable SQLite',async()=>{
  const folder=mkdtempSync(path.join(tmpdir(),'drew-checkout-fixture-'));
  const dbPath=path.join(folder,'orders.sqlite');
  try{
    const before=setup({dbPath});
    const o=await (await before.create('card')).json();
    assert.equal((await before.cardEvent(o)).status,200);
    const paid=await (await before.status(o)).json();
    before.close();
    const after=setup({dbPath});
    assert.deepEqual(await (await after.status(o)).json(),paid);
    after.close();
  }finally{rmSync(folder,{force:true,recursive:true})}
});
