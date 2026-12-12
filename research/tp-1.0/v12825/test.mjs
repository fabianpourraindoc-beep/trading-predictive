import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';
import api from './worker/index.js';
const get=async p=>api.fetch(new Request('https://localhost/'+p));
const saved=await (await get('api/last')).json();
test('Cierres identificados, sin red ni falsas cotizaciones',async()=>{
 delete process.env.TRADING_PUBLIC_FEED;
 const d=await (await get('api/quotes')).json();
 assert.equal(d.q.GLD.price,340.79);
 assert.equal(d.q.TLT.source,'Stock Analysis');
 assert.ok(!d.q.SPY.network);
 assert.equal((await get('estudio')).status,200);
 assert.equal((await get('src/weights.json')).status,404);
});
function ui(){
 const dom={},localStorage={getItem(){return this.v},setItem(k,v){this.v=v}};
 const document={getElementById:id=>dom[id]??={value:'1',setAttribute(){},showModal(){},close(){}}};
 const c=vm.createContext({document,localStorage,window:{addEventListener(){}},navigator:{},setInterval(){},AbortSignal,fetch:()=>new Promise(()=>{}),saved:structuredClone(saved)});
 vm.runInContext(readFileSync('src/app.js','utf8')+';data=saved;render()',c);
 return {dom,run:s=>vm.runInContext(s,c)};
}
test('Compra, venta parcial, persistencia y resultado realizado',async()=>{
 const {dom,run}=ui();
 dom.qty.value=3;dom.qty.oninput();dom.trade.onclick();await dom.confirm.onclick();
 assert.equal(run('account(load()).cash'),897763);
 run('data.q.GLD.price=350');
 dom.sell.onclick();dom.qty.value=2;dom.qty.oninput();dom.trade.onclick();await dom.confirm.onclick();
 assert.equal(run('account(load()).pos.GLD.n'),1);
 assert.equal(run('account(load()).realized'),1842);
 assert.equal(run('account(load()).cash'),967763);
 dom.reset.onclick();await dom.confirm.onclick();assert.equal(run('account(load()).cash'),1000000);
});
test('Sin descubierto, sin cortos, sin fracciones ni ejecución con precio cambiado',async()=>{
 const {dom,run}=ui();
 for(const n of [0,.5,-1,50]){dom.qty.value=n;dom.qty.oninput();assert.ok(dom.trade.disabled)}
 dom.qty.value=1;dom.sell.onclick();assert.ok(dom.trade.disabled);
 dom.buy.onclick();dom.trade.onclick();run('data.q.GLD.price+=1');await dom.confirm.onclick();
 assert.equal(run('load().length'),0);
 assert.throws(()=>run("account([{a:'SPY',buy:false,price:1,n:1}])"));
});
test('API pública y recursos sin credenciales',async()=>{
 for(const path of ['','app.js','api/last','estudio']){
  const r=await get(path);assert.equal(r.status,200);
  assert.doesNotMatch(await r.text(),/TWELVE_DATA_API_KEY|apikey=/);
 }
});
test('Versión, estudio y pantalla independiente',async()=>{
 const v=await (await get('api/version')).json();
 assert.equal(v.version,'V128.25');assert.equal(v.liveStudy,false);assert.equal(v.referenceVersion,'V128.13');assert.equal(v.mode,'paper');
 assert.equal(v.modelLoaded,!!process.env.QTE_MODEL_FILE);
 assert.match(await (await get('estudio')).text(),/QTE V128.25/);
});
test('Sin cronología común no se publica una estimación',async()=>{
 const {forecast}=await import('./worker/index.js');
 assert.equal(forecast(saved.q),null);
});
test('Con modelo privado se preservan tres probabilidades y el corte', {skip:!process.env.QTE_MODEL_FILE},async()=>{
 const {forecast}=await import('./worker/index.js');
 const q=structuredClone(saved.q);
 for(const a in q){
   q[a].daily=Array.from({length:21},(_,i)=>[String(i),100+i*.1]);
   q[a].price=102;q[a].prev=101.9;
 }
 assert.ok(!forecast(q).p);
 q.GLD.price=105;q.GLD.daily[20][1]=105;
 const model=forecast(q);
 assert.equal(model.a,'GLD');assert.equal(model.p.length,3);
 assert.ok(model.p.every(v=>v>=0)&&Math.abs(model.p.reduce((a,b)=>a+b)-1)<1e-12);
 q.SPY.daily[10][0]='otra';assert.equal(forecast(q),null);
});
