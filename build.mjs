import { cp, mkdir, readdir, stat, rm, writeFile, readFile } from 'node:fs/promises';
import { resolve } from 'node:path';
const dist=resolve('dist');
const src=resolve('src');
await rm(dist,{force:true,recursive:true});
await mkdir(dist,{recursive:true});
for(const entry of await readdir(src,{withFileTypes:true})){
  // Build only explicit, reviewable static types.
  if(!entry.isDirectory()&&!/\.(html|mjs|css|txt|json|svg|webp)$/.test(entry.name))continue;
  await cp(resolve(src,entry.name),resolve(dist,entry.name),{recursive:true,force:true});
}
const proofRoot=process.env.DREW_PRIVATE_PROOF_DIR;
if(proofRoot){
  const root=resolve(proofRoot); if(!(await stat(root)).isDirectory())throw new Error('Proof asset directory not found');
  for(const name of await readdir(root)){
    if(name==='proof.json'){await cp(resolve(root,name),resolve(dist,name),{force:true});continue;}
    if(!/^[0-9]{2}-(full|thumb)\.webp$/.test(name))continue;
    await mkdir(resolve(dist,'proof'),{recursive:true});
    await cp(resolve(root,name),resolve(dist,'proof',name),{force:true});
  }
}

let checkoutApiOrigin = '';
if(process.env.DREW_SANDBOX_API_ORIGIN){
  const api = new URL(process.env.DREW_SANDBOX_API_ORIGIN);
  if(!['https:'].includes(api.protocol) && !(api.protocol==='http:' && ['127.0.0.1','localhost'].includes(api.hostname))) throw new Error('Invalid checkout API protocol');
  if(api.username || api.password || api.pathname!=='/' || api.search || api.hash) throw new Error('Use exact checkout API origin only');
  checkoutApiOrigin=api.origin;
}
await writeFile(resolve(dist,'checkout-config.json'),JSON.stringify({checkoutApiOrigin})+'\n');
if(checkoutApiOrigin && !checkoutApiOrigin.includes("'")){
  const checkoutFile=resolve(dist,'checkout.html');
  const checkout=await readFile(checkoutFile,'utf8');
  await writeFile(checkoutFile,checkout.replace("connect-src 'self';","connect-src 'self' "+checkoutApiOrigin+";"));
}
