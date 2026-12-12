import {createServer} from 'node:http';
import api from './worker/index.js';
const server=createServer(async(req,res)=>{
 try{
  if(req.method!=='GET'&&req.method!=='HEAD'){res.writeHead(405);res.end();return}
  const response=await api.fetch(new Request('http://localhost'+req.url));
  res.writeHead(response.status,{...Object.fromEntries(response.headers),'X-Content-Type-Options':'nosniff','Referrer-Policy':'no-referrer','Content-Security-Policy':"default-src 'self'; script-src 'self' 'unsafe-inline'; style-src 'self' 'unsafe-inline'; frame-ancestors 'self'; base-uri 'none'"});
  res.end(Buffer.from(await response.arrayBuffer()));
 }catch{res.writeHead(503);res.end('Servicio temporalmente no disponible')}
});
server.listen(Number(process.env.PORT||18731),'127.0.0.1');
