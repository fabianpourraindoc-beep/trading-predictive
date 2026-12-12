import {mkdirSync,readFileSync,writeFileSync} from 'node:fs';
mkdirSync('worker',{recursive:true});
const get=f=>readFileSync('src/'+f,'utf8');
writeFileSync('worker/index.js',['html:index.html','client:app.js','study:study.html'].map(s=>{
 const [k,f]=s.split(':');return 'const '+k+'='+JSON.stringify(get(f))+';';
}).join('\n')+'\n'+get('server.js'));
