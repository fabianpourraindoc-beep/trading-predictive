const assert=require('node:assert/strict');
const html=require('node:fs').readFileSync(__dirname+'/TP-1.0-QTE-V128.html','utf8');
const item=()=>({children:[],dataset:{},setAttribute(k,v){this[k]=v},append(b){this.children.push(b)},innerHTML:''});
const nodes={};
const document={getElementById:id=>nodes[id]??=item(),createElement:item};
eval(html.split('<script>')[1].split('</script>')[0]);
assert.equal(nodes.tabs.children.length,4);
for(const [i,n] of [159,54,64,41].entries()){
 nodes.tabs.children[i].onclick();
 assert.ok(nodes.hits.textContent.startsWith(n+' aciertos'));
 assert.equal(nodes.tabs.children[i]['aria-pressed'],true);
}
for(const [day,points] of [[0,'20,00'],[3,'17,00'],[6,'15,50']]){
 nodes.age.value=day;nodes.age.oninput();assert.ok(nodes.contrib.textContent.includes(points));
}
assert.equal(nodes.periods.innerHTML.match(/<tr>/g).length,3);
console.log('4 filtros, 3 intervalos y 3 periodos OK');

eval(html.split('<script>')[2].split('</script>')[0]);
for(const [i,n] of [34,16,18,178,7,2,9].entries()){
 nodes.range.children[i].onclick();
 assert.ok(nodes.record.textContent.startsWith(n+' aciertos'));
 assert.equal(nodes.assets.innerHTML.match(/<tr>/g).length,3);
 assert.equal(nodes.range.children[i]['aria-pressed'],'true');
}
console.log('7 períodos de V128.13 y tres activos OK');
