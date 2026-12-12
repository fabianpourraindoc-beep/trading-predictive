import {readFileSync} from 'node:fs';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import {createHash} from 'node:crypto';
const meta=JSON.parse(readFileSync('version-v12825.json'));
const page=readFileSync(meta.entry,'utf8');
assert.equal(createHash('sha256').update(page).digest('hex'),meta.sha256);
assert.doesNotMatch(page,/fetch\(|TWELVE_DATA_API_KEY|QTE_MODEL_FILE/);
const node=()=>({value:'1',children:[],setAttribute(){},showModal(){},close(){},append(b){this.children.push(b)}});
const dom={},localStorage={getItem(){return this.v},setItem(k,v){this.v=v}};
const document={getElementById:id=>dom[id]??=node(),createElement:node};
function visit(){
 const ctx=vm.createContext({document,localStorage,window:{addEventListener(){}},navigator:{}});
 vm.runInContext(page.split('<script>')[1].split('</script>')[0],ctx);
}
visit();
assert.equal(dom.tabs.children.length,4);
for(const [i,n] of [8,4,1,3].entries()){
 dom.tabs.children[i].onclick();
 assert.ok(dom.stats.innerHTML.includes('Aciertos</small><b>'+n+'</b>'));
}
for(const s of ['GLD','SPY','TLT']){
 dom.assets.onclick({target:{closest:()=>({dataset:{a:s}})}});
 dom.buy.onclick();dom.trade.onclick();await dom.confirm.onclick();
 assert.ok(dom.positions.innerHTML.includes(s));
}
visit();
assert.ok(dom.positions.innerHTML.includes('TLT'));
dom.sell.onclick();dom.trade.onclick();await dom.confirm.onclick();
assert.ok(!dom.positions.innerHTML.includes('GLD'));
console.log('Wallet, persistencia, tres símbolos, cuatro pestañas y huella OK');
