(() => {
  'use strict';
  function trazar(rows,velas){
    const lo=Math.min(...rows.map(r=>velas?r[3]:r[1])), hi=Math.max(...rows.map(r=>velas?r[2]:r[1]));
    const y=p=>18+210*(hi-p)/(hi-lo||1), step=606/rows.length,x=i=>12+step*(i+.5);
    let svg='<svg viewBox="0 0 700 252" width="100%" role="img" aria-label="Precio diario">';
    for(let k=0;k<5;k++){
      const v=lo+(hi-lo)*k/4;
      svg+='<path d="M12 '+y(v)+'h606" stroke="currentColor" opacity=".12"/><text fill="currentColor" x="624" y="'+(y(v)+4)+'" font-size="12">'+Number(v.toPrecision(6))+'</text>';
    }
    if(velas)rows.forEach(([,o,h,l,c],i)=>{
      const color=c>=o?'#008675':'#c64e30', w=step*.68;
      svg+='<g stroke="'+color+'" fill="'+color+'"><line x1="'+x(i)+'" x2="'+x(i)+'" y1="'+y(h)+'" y2="'+y(l)+'"/><rect x="'+(x(i)-w/2)+'" y="'+Math.min(y(o),y(c))+'" width="'+w+'" height="'+Math.max(.9,Math.abs(y(c)-y(o)))+'"/></g>';
    });
    else svg+='<polyline fill="none" stroke="#168ba1" stroke-width="2.5" points="'+rows.map((r,i)=>x(i)+','+y(r[1])).join(' ')+'"/>';
    return svg+'</svg>';
  }
  async function montar(art,id){
    const box=document.createElement('section'); box.className='tarjeta';box.dataset.qteSerie=id;
    art.prepend(box);
    try{
      const resp=await fetch('/api/demo/grafico-diario/'+encodeURIComponent(id),{cache:'no-store'});
      if(!resp.ok)throw Error();
      const d=await resp.json();
      if(!Array.isArray(d.serie)||d.serie.length<2)throw Error();
      let mode=d.velas.length>=2,n=63;
      box.innerHTML='<h2>Precio diario</h2><p></p><button type="button">Velas</button> <button type="button">Línea</button> <select aria-label="Sesiones"><option>21</option><option selected>63</option><option>126</option><option>252</option></select><div></div><output></output>';
      const [bars,line]=box.querySelectorAll('button'),plot=box.querySelector('div'),info=box.querySelector('output');
      bars.disabled=d.velas.length<2;
      function render(){
        const rows=(mode?d.velas:d.serie).slice(-n);
        if(!rows.every(r=>r.length===(mode?5:2)&&r.slice(1).every(Number.isFinite)))throw Error();
        bars.setAttribute('aria-pressed',String(mode));line.setAttribute('aria-pressed',String(!mode));
        box.querySelector('p').textContent=d.fuente+' · '+rows[0][0]+' — '+rows.at(-1)[0]+(bars.disabled?' · Solo cierres disponibles':'');
        plot.innerHTML=trazar(rows,mode);
        const show=r=>info.textContent=r[0]+' · '+(mode?'Apertura '+r[1]+' · Máximo '+r[2]+' · Mínimo '+r[3]+' · Cierre '+r[4]:'Cierre '+r[1]);
        show(rows.at(-1));
        plot.onpointermove=e=>{const b=plot.querySelector('svg').getBoundingClientRect();show(rows[Math.max(0,Math.min(rows.length-1,Math.floor(((e.clientX-b.left)*700/b.width-12)/606*rows.length)))]);};
      }
      bars.onclick=()=>{mode=true;render()};line.onclick=()=>{mode=false;render()};
      box.querySelector('select').onchange=e=>{n=Number(e.target.value);render()};render();
    }catch{box.textContent='Serie diaria no disponible. Revisar la cobertura del proveedor.'}
  }
  function check(){
    const art=document.querySelector('article.dm-ficha'), m=/^#\/ficha\/([^/?]+)/.exec(location.hash);
    if(!art||!m)return;
    const id=decodeURIComponent(m[1]), old=art.querySelector('[data-qte-serie]');
    if(old?.dataset.qteSerie===id)return;
    old?.remove();
    if(art.querySelector('.dm-simbolo')?.textContent.trim().startsWith(id.split(':').at(-1)))montar(art,id);
  }
  new MutationObserver(check).observe(document.body,{subtree:true,childList:true});
  window.addEventListener('hashchange',check);check();
})();
