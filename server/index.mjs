import { createServer } from 'node:http';
import { Readable } from 'node:stream';
import { createCheckout } from './checkout.mjs';

const env=process.env;
const { handle, close }=createCheckout();
const server=createServer({requestTimeout:15_000,headersTimeout:10_000,maxHeaderSize:8192}, async (req,res)=>{
  try {
    // Never use Host/X-Forwarded-* to build checkout URLs. The public origin is
    // configured on the provider boundary, and forwarded client IPs stay untrusted.
    const method=req.method??'GET', raw=req.url??'/';
    if(!raw.startsWith('/') || raw.startsWith('//') || raw.length>4096) {
      res.writeHead(400); res.end(); return;
    }
    const request=new Request('http://localhost'+raw,{
      method,headers:req.headers,
      ...(['GET','HEAD','OPTIONS'].includes(method)?{}:{body:Readable.toWeb(req),duplex:'half'})
    });
    const result=await handle(request,{ip:req.socket.remoteAddress??'unknown'});
    res.writeHead(result.status,Object.fromEntries(result.headers));
    if(result.body) Readable.fromWeb(result.body).pipe(res); else res.end();
  } catch {if(!res.headersSent)res.writeHead(500,{'Cache-Control':'no-store'});res.end();}
});
server.maxRequestsPerSocket=50;
server.listen(Number(env.PORT??8788),env.HOST??'127.0.0.1');
for(const sig of ['SIGINT','SIGTERM']) process.once(sig,()=>server.close(()=>{close();process.exit(0);}));
