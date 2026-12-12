import {readFileSync} from 'node:fs';
const version='197c3d51a1ee61f46957febdebbfc028d4d2664b';
const model=process.env.QTE_MODEL_FILE?JSON.parse(readFileSync(process.env.QTE_MODEL_FILE,'utf8')):null;
if(model&&(model.version!==version||model.through!=='2024-12-19'||model.weights?.length!==7||
 !model.weights.every(r=>r.length===3&&r.every(Number.isFinite))))throw Error('Modelo incompatible');
const weights=model?.weights;
const last=Object.fromEntries([['GLD',340.79,338.14],['SPY',705.29,703.5],['TLT',81.78,81.55]].map(([a,price,prev])=>[a,{price,prev,source:'Stock Analysis',time:1797022800,daily:[]}]));
const symbols=['GLD','SPY','TLT'];
const ny=t=>new Intl.DateTimeFormat('sv-SE',{timeZone:'America/New_York'}).format(t*1000);
const session=t=>{
 const d=new Date(t*1000);
 const v=new Intl.DateTimeFormat('en-GB',{weekday:'short',timeZone:'America/New_York',hour:'2-digit',minute:'2-digit'}).format(d);
 const h=v.slice(-5);
 return !/Sat|Sun/.test(v)&&h>='09:30'&&h<'16:00'
};
async function live(s){
 const key=process.env.TWELVE_DATA_API_KEY;
 if(!key||process.env.TRADING_PUBLIC_FEED!=='enabled')throw Error('disabled');
 const r=await fetch('https://api.twelvedata.com/time_series?symbol='+s+'&interval=1day&outputsize=23&timezone=America%2FNew_York&apikey='+encodeURIComponent(key),{signal:AbortSignal.timeout(5000)});
 const body=await r.json();
 if(!r.ok||body.meta?.symbol!==s||body.meta.currency!=='USD')throw Error('feed');
 const series=body.values.map(v=>[v.datetime,Number(v.close)]).reverse();
 if(series.length<21||series.some(([d,v],i)=>!/^20\d\d-\d\d-\d\d$/.test(d)||!(v>0)||i&&d<=series[i-1][0]))throw Error('series');
 const t=await fetch('https://api.twelvedata.com/quote?symbol='+s+'&apikey='+encodeURIComponent(key),{signal:AbortSignal.timeout(5000)});
 const q=await t.json(),time=Number(q.last_quote_at??q.timestamp),price=Number(q.close);
 if(!t.ok||q.symbol!==s||q.currency!=='USD'||!(price>0)||!(time>=last[s].time)||time>Date.now()/1000+60)throw Error('quote');
 const daily=series.filter(([d])=>d<ny(time));
 if(daily.length<20)throw Error('history');
 const prev=daily.at(-1)[1];
 daily.push([ny(time),price]);
 return {price,prev,daily:daily.slice(-22),source:'Twelve Data',time,network:true};
}
export function forecast(quotes){
 if(!weights)return null;
 const date=ny(quotes.GLD.time);
 if(!symbols.every(s=>ny(quotes[s].time)===date&&quotes[s].daily.length>=21))return null;
 const days=quotes.GLD.daily.slice(-21).map(r=>r[0]).join(',');
 if(symbols.some(s=>quotes[s].daily.slice(-21).map(r=>r[0]).join(',')!==days))return null;
 const jumps=s=>100*(quotes[s].price/quotes[s].prev-1);
 const a=symbols.slice().sort((a,b)=>Math.abs(jumps(b))-Math.abs(jumps(a)))[0];
 const j=jumps(a);
 if(Math.abs(j)<2)return {a,j,date};
 const z=quotes[a].daily.slice(-21);
 const vol=Math.sqrt(z.slice(1,-1).reduce((v,r,i)=>v+(100*(r[1]/z[i][1]-1))**2,0)/19);
 if(!vol)return null;
 const sign=Math.sign(j),h=symbols.filter(s=>s!==a).reduce((v,s)=>v+jumps(s)/2,0);
 const f=[1,sign,Math.tanh(Math.log(vol)),Math.tanh(Math.abs(j)/vol-2),...[j,h,j-h].map(v=>Math.tanh(sign*v/vol))];
 const raw=[.495,.01,.495].map((v,k)=>v+weights.reduce((t,row,i)=>t+row[k]*f[i],0));
 const b=raw.slice().sort((a,b)=>b-a);
 const adj=Math.max(...b.map((_,i)=>(b.slice(0,i+1).reduce((v,x)=>v+x,0)-1)/(i+1)));
 const p=raw.map(v=>Math.max(0,v-adj));
 return {a,j,date,p:sign<0?p.reverse():p};
}
let cache;
let inflight;
function market(){return inflight??=retrieve().finally(()=>{inflight=null})}
async function retrieve(){
 const now=Date.now()/1000;
 if(cache&&now-cache.at<60)return cache;
 const q={};
 await Promise.all(symbols.map(async s=>{
  try{q[s]=await live(s)}catch{q[s]=last[s]}
  if(cache?.q[s].time>q[s].time)q[s]={...cache.q[s],network:false};
 }));
 const open=session(now);
 const data={at:now,open,q,model:open||symbols.some(s=>!q[s].network||session(q[s].time)||now-q[s].time>4*86400)?null:forecast(q)};
 cache=data;
 return data;
}
export default {async fetch(req){
 const path=new URL(req.url).pathname;
 if(path==='/api/version')return Response.json({version:'V128.25',studyCommit:'d36b191868d3f5a16fd84432b19403257a3a9f29',studyMode:'historical',liveStudy:false,referenceVersion:'V128.13',reference:version,modelLoaded:!!weights,mode:'paper'});
 if(path==='/api/quotes')return Response.json(await market(),{headers:{'Cache-Control':'no-store'}});
 if(path==='/api/last')return Response.json({q:last,model:null,open:session(Date.now()/1000)});
 if(path==='/app.js')return new Response(client,{headers:{'Content-Type':'text/javascript; charset=utf-8'}});
 if(path==='/'||path==='/estudio')return new Response(path==='/'?html:study,{headers:{'Content-Type':'text/html; charset=utf-8','Cache-Control':'no-store'}});
 return new Response('404',{status:404});
}};
