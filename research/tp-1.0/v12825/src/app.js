'use strict';
const $=id=>document.getElementById(id), names={GLD:'SPDR Gold Shares',SPY:'SPDR S&P 500',TLT:'iShares 20+ Year Treasury'},tickers=Object.keys(names);
const usd=n=>(n/100).toLocaleString('en-US',{style:'currency',currency:'USD'}),pct=n=>(n>0?'+':'')+n.toFixed(2)+'%',fmt=t=>new Date(t*1000).toLocaleString('es-AR',{timeZone:'America/New_York',dateStyle:'short',timeStyle:'short'})+' ET';
const key='qte.paper.v12813',initial=1000000;
let disconnected=false,data,s='GLD',buy=true,updating=false,lock=null,orders=[],error=false;
const cents=a=>Math.round(data.q[a].price*100);
function account(list){
 const pos=Object.fromEntries(tickers.map(a=>[a,{n:0,cost:0}]));
 let cash=initial,realized=0;
 for(const t of list){
  const p=pos[t.a],v=t.n*t.price;
  if(!p||![t.n,t.price,v].every(x=>Number.isSafeInteger(x)&&x>0)||typeof t.buy!=='boolean')throw Error('Orden inválida');
  if(t.buy){
   if(v>cash)throw Error('Saldo insuficiente');
   cash-=v;p.n+=t.n;p.cost+=v;
  }else{
   if(t.n>p.n)throw Error('Posición insuficiente');
   const cost=Math.round(p.cost*t.n/p.n);
   realized+=v-cost;cash+=v;p.n-=t.n;p.cost-=cost;
  }
 }
 return {pos,cash,realized};
}
const load=()=>JSON.parse(localStorage.getItem(key)||'[]');
const table=(head,rows,empty)=>rows.length?'<table><thead><tr>'+head.map(v=>'<th>'+v+'</th>').join('')+'</tr></thead><tbody>'+rows.map(row=>'<tr>'+row.map(v=>'<td>'+v+'</td>').join('')+'</tr>').join('')+'</tbody></table>':'<p class="meta">'+empty+'</p>';
function wallet(){
 const {cash,pos,realized}=account(orders);
 let invested=0;
 const rows=tickers.filter(a=>pos[a].n).map(a=>{
  const p=pos[a],v=cents(a)*p.n;invested+=v;
  return [a,p.n,usd(p.cost/p.n),usd(cents(a)),usd(v),usd(v-p.cost)];
 });
 $('metrics').innerHTML=[['Patrimonio',cash+invested],['Efectivo',cash],['Valor en activos',invested],['Resultado total',cash+invested-initial]].map(([k,v])=>'<div><small>'+k+'</small><b>'+usd(v)+'</b></div>').join('');
 $('positions').innerHTML=table(['Activo','Cantidad','Costo medio','Precio','Valor','Resultado abierto'],rows,'Todavía no hay posiciones.')+'<small>Resultado realizado '+usd(realized)+'</small>';
 $('history').innerHTML=table(['Hora ET','Operación','Activo','Unidades','Precio','Total','Precio de referencia'],orders.slice().reverse().map(t=>[fmt(t.at),t.buy?'Compra':'Venta',t.a,t.n,usd(t.price),usd(t.n*t.price),fmt(t.time)]),'Las operaciones confirmadas se registran aquí.');
 $('csv').disabled=!orders.length;
}
function chart(daily){
 if(daily.length<2){$('plot').innerHTML='<p class="info">Cierre de respaldo. Falta conectar la serie de mercado para mostrar el gráfico.</p>';return}
 const prices=daily.map(r=>r[1]),low=Math.min(...prices),high=Math.max(...prices),range=high-low||1;
 const coords=prices.map((p,i)=>[9+568*i/(prices.length-1),165-144*(p-low)/range]);
 const path='M'+coords.map(r=>r.join(',')).join(' L'),date=d=>d.slice(8)+'/'+d.slice(5,7);
 $('plot').innerHTML='<svg viewBox="0 0 655 202" width="100%" role="img" aria-label="Cierres diarios en dólares"><defs><linearGradient id="grad" x2="0" y2="1"><stop stop-color="#21b697" stop-opacity=".26"/><stop offset="1" stop-color="#21b697" stop-opacity=".01"/></linearGradient></defs>'+[0,.5,1].map(v=>'<path d="M9 '+(165-v*144)+'h568" stroke="#dde6e9" stroke-dasharray="5 4"/><text x="586" y="'+(170-v*144)+'" fill="#546875" font-size="15">'+(low+range*v).toFixed(2)+'</text>').join('')+'<path d="'+path+' L577 176H9Z" fill="url(#grad)"/><path d="'+path+'" stroke="#008570" fill="none" stroke-width="3"/>'+coords.map(([x,y],i)=>'<circle cx="'+x+'" cy="'+y+'" r="'+(i===prices.length-1?5:3)+'" fill="#008570"><title>'+daily[i][0]+' · '+usd(Math.round(prices[i]*100))+'</title></circle>').join('')+[0,Math.floor(prices.length/2),prices.length-1].map(i=>'<text x="'+Math.max(2,coords[i][0]-21)+'" y="197" font-size="16" fill="#546875">'+date(daily[i][0])+'</text>').join('')+'</svg>';
}
function status(q){
 if(disconnected)return "Referencia sin conexión";if(!q.network)return q.source==='Stock Analysis'?'Cierre guardado':'Precio anterior guardado';
 if(q.source==='Stock Analysis')return 'Cierre publicado';
 if(!data.open)return 'Último precio';
 return Date.now()/1000-q.time<120?'Precio recibido':'Precio demorado';
}
function order(){
 if(!data)return;
 const {pos,cash}=account(orders),n=Number($('qty').value),q=data.q[s];
 $('unit').textContent=usd(cents(s));$('avail').textContent=buy?usd(cash):pos[s].n+' unidades';
 $('total').textContent=Number.isSafeInteger(n)&&n>0?usd(n*cents(s)):'—';
 $('mode').textContent=status(q)+' · '+fmt(q.time);
 $('buy').setAttribute('aria-pressed',buy);$('sell').setAttribute('aria-pressed',!buy);
 $('trade').textContent=buy?'Revisar compra':'Revisar venta';
 const msg=error?'No se puede guardar la cartera en este navegador.':!Number.isSafeInteger(n)||n<=0?'Ingresá una cantidad entera positiva.':buy&&n*cents(s)>cash?'Saldo insuficiente.':!buy&&n>pos[s].n?'No tenés esa cantidad.':'';
 $('trade').disabled=!!msg;$('feedback').textContent=msg;
}
function render(){
 const q=data.q[s],model=data.model;
 $('market').textContent=(data.open?'Horario regular de Nueva York':'Fuera del horario regular')+' · '+(tickers.some(a=>data.q[a].network)?'Consulta '+fmt(data.at):'Sin cotización online · Referencias guardadas');
 $('assets').innerHTML=tickers.map(a=>{
 const r=data.q[a],c=100*(r.price/r.prev-1);
 return '<button class="asset" aria-pressed="'+(a===s)+'" data-a="'+a+'"><span class="icon">'+a[0]+'</span><div><b>'+a+'</b><small class="name">'+names[a]+'</small></div><div class="price"><b>'+usd(cents(a))+'</b><small class="'+(c>=0?'pos':'neg')+'">'+pct(c)+'</small></div></button>';
 }).join('');
 $('symbol').textContent=s;$('title').textContent=s+' · '+names[s];$('price').textContent=usd(cents(s));
 $('state').textContent=status(q);$('time').textContent=q.source+' · '+fmt(q.time)+' · Serie diaria';
 const c=100*(q.price/q.prev-1);$('change').textContent=pct(c);$('change').className=c>=0?'pos':'neg';chart(q.daily);
 $('model').textContent=!model?'Sin lectura hasta contar con cierres comparables de los tres activos.':!model.p?'Sin señal al '+model.date+'. Ningún salto alcanzó el 2 % al cierre.':model.a!==s?'El salto más grande al '+model.date+' corresponde a '+model.a+'. Solo se evalúa un activo por fecha.':model.date+' · Estimación para la rueda siguiente · '+['Baja','Estabilidad','Suba'].map((k,i)=>k+' '+(100*model.p[i]).toFixed(1)+' %').join(' · ')+' · Sin calibrar';
 wallet();order();
}
async function update(){
 if(updating)return;updating=true;$('refresh').disabled=true;
 try{
  const res=await fetch('./api/quotes',{cache:'no-store',signal:AbortSignal.timeout(13500)});
  if(!res.ok)throw Error();
  const current=await res.json();
  if(!tickers.every(a=>current.q[a]?.price>0))throw Error();
  disconnected=false;data=current;render();
 }catch{
  if(data){disconnected=true;order();$("market").textContent='Sin conexión · Se conserva la última consulta';$('state').textContent='Última referencia guardada'}
  else $('market').textContent='Sin datos disponibles. Volvé a actualizar.';
 }finally{updating=false;$('refresh').disabled=false}
}
$('assets').onclick=e=>{const b=e.target.closest('button');if(b){s=b.dataset.a;render()}};
$('buy').onclick=()=>{buy=true;order()};$('sell').onclick=()=>{buy=false;order()};
$('qty').oninput=order;
$('max').onclick=()=>{const a=account(orders);$('qty').value=buy?Math.floor(a.cash/cents(s)):a.pos[s].n;order()};
$('refresh').onclick=update;
$('trade').onclick=()=>{
 const q=data.q[s];
 lock={a:s,n:Number($('qty').value),buy,price:cents(s),time:q.time,source:q.source,mode:status(q)};
 $('question').textContent=buy?'Confirmar compra virtual':'Confirmar venta virtual';
 $('review').textContent=lock.n+' × '+s+' a '+usd(lock.price)+' por '+usd(lock.price*lock.n)+'. '+lock.mode+' de '+q.source+' del '+fmt(q.time)+'. Solo simulación.';
 $('confirm').textContent='Confirmar simulación';$('modal').showModal();
};
$('reset').onclick=()=>{lock=null;$('question').textContent='¿Reiniciar la cartera?';$('review').textContent='Se borrarán las posiciones y el historial de este navegador. Volverás a USD 10.000 virtuales.';$('confirm').textContent='Reiniciar';$('modal').showModal()};
$('cancel').onclick=()=>$('modal').close();
$('confirm').onclick=async()=>{
 $('modal').close();const t=lock;
 function execute(){
  if(t&&(t.mode!==status(data.q[t.a])||t.price!==cents(t.a)||t.time!==data.q[t.a].time))throw Error('Cambió la referencia. Revisá la orden otra vez.');
  const next=t?[...load(),{...t,at:Date.now()/1000}]:[];
  account(next);localStorage.setItem(key,JSON.stringify(next));orders=next;render();
  $('feedback').textContent=t?'Operación registrada en tu wallet.':'Cartera reiniciada.';
 }
 try{if(navigator.locks)await navigator.locks.request(key,execute);else execute()}catch(e){$('feedback').textContent=e.message}
};
$('csv').onclick=()=>{
 const csv=['hora_utc,tipo,activo,cantidad,precio_usd,total_usd,precio_utc,fuente,modo',...orders.map(t=>[new Date(t.at*1000).toISOString(),t.buy?'compra':'venta',t.a,t.n,t.price/100,t.n*t.price/100,new Date(t.time*1000).toISOString(),t.source,t.mode].join(','))].join('\n');
 const link=document.createElement('a');link.href=URL.createObjectURL(new Blob([csv],{type:'text/csv'}));link.download='wallet-qte.csv';link.click();setTimeout(()=>URL.revokeObjectURL(link.href),5000);
};
window.addEventListener('storage',e=>{if(e.key===key){orders=load();render()}});
try{orders=load();account(orders)}catch{orders=[];error=true}
fetch('./api/last').then(r=>r.json()).then(x=>{if(!data){data=x;render()}}).catch(()=>{});
update();setInterval(update,60000);
