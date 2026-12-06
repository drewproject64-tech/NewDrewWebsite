const $=s=>document.querySelector(s);
const form=$('#order'), help=$('#checkout-help'), badge=$('#checkout-badge'), alert=$('#checkout-error');
const method=$('#method'), country=$('#country'), countryRow=$('#card-country');
const details=$('#order-details'), statusBox=$('#order-status'), payLink=$('#hosted-checkout');
let current=null;
let origin = window.location.origin;
const safeHosted = value => {
  try{
    const url=new URL(value);
    const allowed=['pay.sandbox.checkout.com','sandbox.nowpayments.io','account-sandbox.nowpayments.io','pay.sandbox.nowpayments.io'];
    return url.protocol==='https:'&&!url.username&&!url.password&&!url.port&&allowed.includes(url.hostname)?url.href:null;
  }catch{return null;}
};
async function api(path,options={}){
  const response=await fetch(new URL(path.replace(/^\./,''),origin),{cache:'no-store',...options});
  if(!response.ok||!(response.headers.get('content-type')||'').includes('application/json'))throw new Error('The sandbox request could not be completed.');
  return response.json();
}
function syncMethod(){
  const isCard=method.value==='card';countryRow.hidden=!isCard;country.required=isCard;
}
method.addEventListener('change',syncMethod);
async function verifyConfig(){
  try{
    const boot=await fetch('./checkout-config.json',{cache:'no-store'}).then(r=>r.ok?r.json():null).catch(()=>null);
    if(boot?.checkoutApiOrigin){
      const selected=new URL(boot.checkoutApiOrigin);
      if((selected.protocol==='https:'||(selected.protocol==='http:'&&['127.0.0.1','localhost'].includes(selected.hostname)))&&!selected.username&&!selected.password)origin=selected.origin;
    }
    const config=await api('./api/payment-config');
    if(config.mode!=='sandbox')throw new Error('Not a sandbox.');
    for(const [key,label] of [['card','Card (sandbox)'],['usdt','USDT (sandbox)']])if(config.methods?.[key]===true)method.add(new Option(label,key));
    if(!method.options.length)throw new Error('No sandbox credentials.');
    badge.textContent='Sandbox only';help.textContent='Use test data. No live payment or production access is possible.';form.hidden=false;syncMethod();
  }catch{
    badge.textContent='Payments off on this preview';help.textContent='Card and USDT sandbox credentials are not connected here. No funds can be accepted.';
  }
}
const configChecked=verifyConfig();
let restoring=null;
try{restoring=JSON.parse(sessionStorage.getItem('drew-sandbox-order')||'null');}catch{}
function showOrder(data){
  statusBox.hidden=false;
  const status=typeof data.status==='string'?data.status.replaceAll('_',' '):'unknown';
  details.textContent='Test order: '+data.id+'\nStatus: '+status+
    (data.entitlementExpiresAt?'\nTest access expires: '+new Date(data.entitlementExpiresAt).toLocaleString():'');
  if(['paid','confirmed','expired','failed','refunded','disputed'].includes(data.status))payLink.hidden=true;
}
const refresh=async()=>{
  if(!current)return;
  try{
    alert.textContent='';
    showOrder(await api('./api/orders/'+encodeURIComponent(current.id),{headers:{Authorization:'Bearer '+current.statusToken}}));
  }catch{alert.textContent='The order status could not be loaded. Try again without creating a second order.';}
};
$('#refresh-status').addEventListener('click',refresh);
if(restoring&&typeof restoring.id==='string'&&typeof restoring.statusToken==='string'){current=restoring;configChecked.then(refresh);}
form.addEventListener('submit',async event=>{
  event.preventDefault();if(!form.reportValidity())return;
  const submit=form.querySelector('button[type="submit"]');submit.disabled=true;alert.textContent='';
  const data=Object.fromEntries(new FormData(form));if(data.method==='card')data.country=String(data.country).toUpperCase();else delete data.country;
  try{
    const order=await api('./api/orders',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(data)});
    if(typeof order.id!=='string'||typeof order.statusToken!=='string')throw new Error('Invalid sandbox response.');
    current={id:order.id,statusToken:order.statusToken};
    try{sessionStorage.setItem('drew-sandbox-order',JSON.stringify(current));}catch{}
    showOrder(order);const url=safeHosted(order.checkoutUrl);payLink.hidden=!url;
    if(url)payLink.href=url;else alert.textContent='The sandbox did not provide a recognized hosted payment URL.';
  }catch{alert.textContent='Could not create a sandbox checkout. Verify the test values and configuration before trying again.';}
  finally{submit.disabled=false;}
});
