(() => {
  'use strict';
  // Sólo agregados de QTE 35ff95385d036c52983c474239249fb35b92d53f.
  // Total, algún acierto, [ingresos, propuestas, aciertos] por rueda y motivos al final.
  const data = {
    Todos:[293,201,[[34,4,2],[30,1,1],[29,3,0],[26,0,0]],[11,10,4,1]],
    GLD:[101,66,[[8,0,0],[8,0,0],[8,1,0],[7,0,0]],[4,3,0,0]],
    SPY:[123,88,[[22,4,2],[18,1,1],[17,2,0],[15,0,0]],[5,6,3,1]],
    TLT:[69,47,[[4,0,0],[4,0,0],[4,0,0],[4,0,0]],[2,1,1,0]]
  };
  function panel(asset) {
    const [n,w,rounds,reasons]=data[asset];
    const percent=(100*w/n).toFixed(2).replace('.',',');
    const body=rounds.map(([a,b,c],i)=>'<tr>'+[i+5,a,b,c,b-c,a-b].map(x=>'<td>'+x+'</td>').join('')+'</tr>').join('');
    const why=['Sin votos','Un solo voto','Votos opuestos','Neutralización'].map((s,i)=>'<li>'+s+' <b>'+reasons[i]+'</b></li>').join('');
    return '<h3>'+asset+' · '+percent+' %</h3><p>'+w+' de '+n+' episodios tuvieron algún acierto en distintos horizontes. Quedan '+(n-w)+' pendientes. Esta cobertura histórica no estima la probabilidad de acertar la próxima sesión.</p>'+
      '<h4>Revisión experimental de las abstenciones</h4><div class="scroll"><table><thead><tr><th>Rueda</th><th>Entran</th><th>Propuestas</th><th>Aciertos</th><th>Errores</th><th>Siguen</th></tr></thead><tbody>'+body+'</tbody></table></div>'+
      '<h4>Por qué quedaron '+reasons.reduce((a,b)=>a+b)+' abstenciones</h4><ul>'+why+'</ul>';
  }
  function mount(){
    const prev=document.getElementById('qte-12834');
    const anchor=Array.from(document.querySelectorAll('button')).find(b=>['Evidencia para inversores','Investor evidence','Evidence for investors'].includes(b.textContent.trim()));
    if(!anchor){if(prev)prev.remove();return;}
    if(prev)return;
    const host=document.createElement('div'); host.id='qte-12834';
    const root=host.attachShadow({mode:'open'});
    root.innerHTML='<style>:host{display:block;font:14px/1.48 system-ui}button{cursor:pointer;border:1px solid #89b9b7;border-radius:8px;padding:9px 12px;background:white;color:#124642;font:inherit;font-weight:600}button[aria-pressed=true],#open{background:#075951;color:white}#open{width:100%;text-align:left;margin:4px 0}dialog{box-sizing:border-box;width:min(650px,94vw);max-height:88dvh;overflow:auto;color:#153449;background:#fff;border:0;border-radius:16px;padding:clamp(14px,3vw,28px);font:15px/1.45 system-ui;text-align:left;white-space:normal}dialog::backdrop{background:#061e32aa}header,nav,li{display:flex;align-items:center;gap:6px;flex-wrap:wrap}header,li{justify-content:space-between}h2{font-size:21px}h3{font-size:27px;color:#08675e;margin:16px 0 4px}h4{margin:16px 0 8px}p{margin:6px 0 14px}.scroll{overflow:auto}table{width:100%;font-size:14px;border-collapse:collapse}td,th{padding:7px;text-align:right;border-bottom:1px solid #dae5ea}th{background:#edf6f5}ul{padding:0}li{padding:3px 0}small{color:#446475}</style>'+
      '<button type="button" id="open" aria-haspopup="dialog">Estudio QTE V128.34</button><dialog aria-labelledby="title"><header><strong>QTE V128.34 · 2012–2024</strong><button type="button" id="close">Cerrar</button></header><h2 id="title">¿Qué pasó después del movimiento brusco?</h2><nav aria-label="Activo"></nav><section aria-live="polite"></section><hr><p>En el conjunto completo, la primera rueda acertó 178 de 293. Las cuatro ruedas extra acertaron 3 de 8 propuestas. En las mismas fechas, la fórmula original acertó 5 de 8. Ninguna propuesta extra superó el control de respaldo histórico.</p><small>Estudio retrospectivo · Sin cambios en las señales M124 ni en las operaciones virtuales · QTE 35ff953</small></dialog>';
    const dialog=root.querySelector('dialog'), nav=root.querySelector('nav');
    function choose(name){
      for(const b of nav.children)b.setAttribute('aria-pressed',String(b.textContent===name));
      root.querySelector('section').innerHTML=panel(name);
    }
    for(const name of Object.keys(data)){
      const b=document.createElement('button');b.type='button';b.textContent=name;
      b.onclick=()=>choose(name);nav.append(b);
    }
    choose('Todos');
    root.querySelector('#open').onclick=()=>dialog.showModal();
    root.querySelector('#close').onclick=()=>dialog.close();
    anchor.after(host);
  }
  new MutationObserver(mount).observe(document.body,{childList:true,subtree:true});
  mount();
})();
