/* TP. Solo lectura, mismo origen. Ningún valor de mercado se genera en la interfaz. */
(() => {
  'use strict';
  const names = {DMT:'Dirección, magnitud y tiempo', DT:'Dirección y tiempo', DM:'Dirección y magnitud',
    MT:'Magnitud y tiempo', D:'Dirección', M:'Magnitud', T:'Tiempo'};
  const make = (tag, text, cls) => {
    const el=document.createElement(tag);
    if(text!=null) el.textContent=String(text);
    if(cls) el.className=cls;
    return el;
  };
  const val=n=>Number.isFinite(n)?n.toLocaleString('es-AR',{maximumFractionDigits:4}):'—';
  const prob=n=>Number.isFinite(n)?val(n*100)+' %':'sin dato';
  const readable=s=>String(s||'sin dato').replaceAll('_',' ').toLowerCase();
  const style=make('style',[
    ':host{display:block;margin:14px 0;line-height:1.45;font:normal 15px/1.5 system-ui;color:#132f40}',
    '*{box-sizing:border-box} section{background:#f6f9fa;border:1px solid #d5e1e6;border-radius:16px;padding:clamp(12px,2vw,26px);overflow-wrap:anywhere}',
    'h2,h3,p{margin:0 0 9px}h2{font-weight:650;font-size:23px;letter-spacing:-.5px}h3{font-size:17px}',
    'nav,.row{display:flex;gap:7px;flex-wrap:wrap;align-items:center;margin:12px 0}button{font:inherit;color:#12404f;cursor:pointer;background:#fff;border:1px solid #a4bdc4;border-radius:8px;padding:6px 11px}button[aria-pressed=true]{background:#0c4956;border-color:#0c4956;color:white}',
    '.grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(250px,100%),1fr));gap:12px;margin:12px 0}article{padding:15px;border:1px solid #cedde3;border-radius:12px;background:white;min-width:0}',
    'small,summary,.muted{color:#446371;font-size:13px}small{display:block}a{color:#075b63;text-underline-offset:3px}summary{cursor:pointer}svg{display:block;width:100%;max-height:110px;margin:8px 0}strong{font-size:18px}details{margin-top:14px}.k{letter-spacing:1.4px;text-transform:uppercase;color:#0b655d;font-size:12px;font-weight:680}.warning{color:#884309}'
  ].join(''));
  let run=0,host;
  async function read(url, signal) {
    const r=await fetch(url,{credentials:'same-origin',cache:'no-store',signal});
    if(!r.ok) throw new Error(String(r.status));
    return r.json();
  }
  const svgNode=(tag,attrs)=>{
    const n=document.createElementNS('http://www.w3.org/2000/svg',tag);
    for(const [k,v] of Object.entries(attrs)) n.setAttribute(k,String(v));
    return n;
  };
  async function plot(box,r,signal) {
    try {
      const data=await read('/api/demo/grafico-diario/'+encodeURIComponent(r.id),signal);
      const valid=(v,n)=>Array.isArray(v)&&v.length===n&&typeof v[0]==='string'&&v[0]<=r.fecha_precio&&v.slice(1).every(x=>Number.isFinite(x)&&x>0);
      const bars=(data.velas||[]).filter(x=>valid(x,5)&&x[2]>=Math.max(x[1],x[4])&&x[3]<=Math.min(x[1],x[4])).slice(-24);
      const candles=r.grupo==='DMT'&&bars.length>1;
      const rows=candles?bars:(data.serie||[]).filter(x=>valid(x,2)).slice(-24);
      if(rows.length<2||rows.some((v,i)=>i&&rows[i-1][0]>=v[0]))throw Error();
      const prices=rows.flatMap(x=>x.slice(1)),min=Math.min(...prices),max=Math.max(...prices);
      const y=p=>min===max?46:88-82*(p-min)/(max-min);
      const dx=280/rows.length, x=i=>dx*(i+.5);
      const title=(candles?'Velas':'Cierres')+' · '+rows[0][0]+' a '+rows.at(-1)[0];
      const svg=svgNode('svg',{viewBox:'0 0 280 94',role:'img','aria-label':title});
      if(candles) rows.forEach(([,o,h,l,c],i)=>{
        const color=c>=o?'#00776b':'#ab4241';
        svg.append(svgNode('line',{x1:x(i),x2:x(i),y1:y(h),y2:y(l),stroke:color}),
          svgNode('rect',{x:x(i)-dx*.29,y:Math.min(y(c),y(o)),width:dx*.58,height:Math.max(1,Math.abs(y(c)-y(o))),fill:color}));
      });
      else svg.append(svgNode('polyline',{points:rows.map((v,i)=>[x(i),y(v[1])].join(',')).join(' '),fill:'none',stroke:'#16716f','stroke-width':2}));
      box.replaceChildren(svg,make('small',title));
    } catch {box.textContent='Historial no disponible para este corte.';}
  }
  function card(r,signal) {
    const a=make('article'), f=r.emision;
    const link=make('a',r.simbolo||r.id);
    link.href='#/ficha/'+encodeURIComponent(r.id);
    const h=make('h3');h.append(link);
    a.append(h,make('small',r.nombre),make('p',val(r.precio)+' '+(r.moneda||'')+' · '+(r.fecha_precio||'sin fecha')));
    if(f){
      a.append(make('p',f.validado?'Emisión registrada · pendiente de evaluación':'En investigación · sin validar','k'));
      if(f.D)a.append(make('strong',f.D==='suba'?'Suba':'Baja'));
      if(f.M)a.append(make('p',(f.D?'Magnitud ':'Magnitud sin sentido definido ')+f.M.map(val).join(' a ')+' %'));
      if(f.T)a.append(make('p','Ventana '+[...new Set(f.T)].join(' a ')));
      const unknown=[...'DMT'].filter(k=>!f[k]);
      if(unknown.length)a.append(make('small','En estudio · '+unknown.map(k=>names[k]).join(', ')));
      const box=make('small','Consultando precios…');a.append(box);plot(box,r,signal);
      if(r.riesgos?.length)a.append(make('small','Riesgos · '+r.riesgos.map(readable).join(' · ')));
      if(r.hechos?.length)a.append(make('small','Hechos · '+r.hechos.map(readable).join(' · ')));
      a.append(make('small',f.emitido+' · '+f.version+' · '+f.proyeccion));
    }
    a.append(make('p','Acción a '+r.horizonte+' sesiones · '+readable(r.accion)));
    if(r.codigos?.length)a.append(make('small',r.codigos.map(readable).join(' · ')));
    return a;
  }
  function paint(root,d,signal) {
    const section=make('section');
    section.append(make('p','TP  /  Pronósticos por plazo','k'),make('h2','Detecciones del corte '+d.fecha_datos));
    const menu=make('nav');menu.setAttribute('aria-label','Sesiones de evaluación');
    for(const n of [5,10,20,63]){
      const b=make('button',n+' sesiones');b.type='button';
      b.setAttribute('aria-pressed',String(n===d.horizonte));b.onclick=()=>load(root,n);menu.append(b);
    }
    section.append(menu,make('p',d.total_ok+' de '+d.total+' con decisión para este plazo · '+d.datos_insuficientes+' sin datos'));
    section.append(make('p',Object.entries(d.conteo).map(([k,v])=>readable(k)+' '+v).join('  ·  '),'muted'));
    section.append(make('p','El plazo es el período de evaluación. Cada detección conserva su fecha prevista si el motor la emitió. Los aciertos se verifican al vencer.','muted'));
    if(d.frescura?.estado==='atrasado')section.append(make('p','Corte histórico. Los precios están desactualizados.','warning'));
    section.append(make('p', d.parciales+' parciales para seguimiento · '+d.validadas+' subas con magnitud validadas por el emisor','muted'));
    if(d.horizonte===5){
      if(d.fichas.length){
        const grid=make('div',null,'grid');
        d.fichas.forEach(r=>grid.append(card(r,signal)));
        section.append(make('h3','Subas detectadas con magnitud · orden de TP'),make('p','El orden no implica una recomendación de compra. Revisá el estado de cada ficha.','muted'),grid);
      }else section.append(make('p','Sin subas verificables con magnitud en el registro de este corte.','warning'));
    }
    const tabs=make('nav'),content=make('div');
    const buttons={};
    const open=k=>{
      Object.keys(buttons).forEach(t=>buttons[t].setAttribute('aria-pressed',String(t===k)));
      const grid=make('div',null,'grid');
      d.destacados[k].forEach(r=>grid.append(card(r,signal)));
      content.replaceChildren(make('h3',names[k]),grid);
      if(!grid.children.length)content.append(make('p','Sin emisiones para esta combinación.','muted'));
    };
    for(const k of Object.keys(names)){
      const b=make('button',k+' · '+d.grupos[k]);b.type='button';b.title=names[k];b.onclick=()=>open(k);
      buttons[k]=b;tabs.append(b);
    }
    section.append(tabs,content,make('p','Sin ejes documentados · '+d.grupos.SIN_EJES,'muted'));
    open(Object.keys(names).find(k=>d.grupos[k])||'DMT');
    const detail=make('details');
    detail.append(make('summary','Cobertura y datos de la distribución'));
    detail.append(make('p',Object.entries(d.faltantes).map(([k,v])=>readable(k)+' '+v).join(' · ')));
    detail.append(make('p','Probabilidad de terminar arriba y ganancia condicional si sube. Son medidas distintas de la magnitud pronosticada y del acierto histórico.','muted'));
    d.lecturas.forEach(r=>{
      const row=make('p',r.simbolo+' · '+prob(r.p_sube)+' de suba · '+prob(r.ganancia_condicional)+' si sube · '+readable(r.accion));
      row.append(make('small',readable(r.metodo_p)));detail.append(row);
    });
    detail.append(make('small',d.generado_utc+' · '+d.catalogo_sha256.slice(0,12)));section.append(detail);
    root.replaceChildren(style.cloneNode(true),section);
  }
  let current;
  async function load(root,h) {
    current?.abort();current=new AbortController();
    const signal=current.signal, key=++run;
    root.replaceChildren(style.cloneNode(true),make('section','Consultando el corte de '+h+' sesiones…'));
    try{
      const d=await read('/api/demo/detecciones-por-plazo?horizonte='+h,signal);
      if(key!==run||!root.host.isConnected)return;
      if(d.horizonte!==h||Object.values(d.grupos).reduce((a,b)=>a+b,0)!==d.total)throw Error();
      paint(root,d,signal);
    }catch(e){
      if(key!==run||signal.aborted)return;
      if(e.message==='401'){root.host.remove();return;}
      root.replaceChildren(style.cloneNode(true),make('section','No se pudo verificar el lote. No se muestran señales.'));
    }
  }
  function render(){
    const dest=document.querySelector('main');
    const enabled=dest&&!/\/login|\/web\//.test(location.pathname)&&/^(#\/?(inicio|dashboard|home)?)?\/?$/.test(location.hash);
    if(!enabled){current?.abort();host?.remove();return;}
    if(host?.isConnected)return;
    host=make('div');host.id='tp-corte-plazo';
    dest.prepend(host);load(host.attachShadow({mode:'open'}),5);
  }
  window.addEventListener('hashchange',render);window.addEventListener('popstate',render);
  let tick;
  new MutationObserver(()=>{clearTimeout(tick);tick=setTimeout(render,100);}).observe(document.body,{subtree:true,childList:true});
  render();
})();
