// MarzRPG · Som por cena: duas camadas (Música e Ambiente), cada uma com liga/desliga e volume próprio.
// Os arquivos ficam em audio/musica-N.mp3 e audio/ambiente-N.mp3 (N = cena 1 a 10).
// Ao trocar de cena, a camada antiga some e a nova entra em crossfade. Cada arquivo faz loop
// cruzando o fim com o começo, então não há corte nem silêncio na volta.
// Usa ctx, master, soundOn e state de index.html. O volume geral (slider "Som") continua valendo para tudo.
(()=>{
  const XF=3;            // segundos do crossfade entre cenas e na volta do loop
  const DEF={mus:35,amb:50};   // padrão baixo: a voz do mestre vem primeiro
  const get=(k,d)=>{try{const v=localStorage.getItem(k);return v===null?d:+v}catch(e){return d}};
  const put=(k,v)=>{try{localStorage.setItem(k,v)}catch(e){}};
  const L={
    mus:{name:'Música',  file:n=>`audio/musica-${n}.mp3`,  vol:get('marz.som.mus.vol',DEF.mus),on:get('marz.som.mus.on',1)===1,tok:0,gain:null,cur:null},
    amb:{name:'Ambiente',file:n=>`audio/ambiente-${n}.mp3`,vol:get('marz.som.amb.vol',DEF.amb),on:get('marz.som.amb.on',1)===1,tok:0,gain:null,cur:null},
  };
  const cache={};
  function load(url){
    if(!cache[url]){
      cache[url]=fetch(url).then(r=>{if(!r.ok)throw new Error(url);return r.arrayBuffer()})
        .then(b=>new Promise((res,rej)=>ctx.decodeAudioData(b,res,rej)));
      cache[url].catch(()=>{delete cache[url]});
    }
    return cache[url];
  }
  const level=l=>l.on?l.vol/100:0;
  function gainOf(l){
    if(!l.gain){l.gain=ctx.createGain();l.gain.gain.value=level(l);l.gain.connect(master)}
    return l.gain;
  }
  // curvas de potência constante: o volume não afunda no meio do crossfade
  const K=256,UP=new Float32Array(K),DOWN=new Float32Array(K);
  for(let i=0;i<K;i++){const a=i/(K-1)*Math.PI/2;UP[i]=Math.sin(a);DOWN[i]=Math.cos(a)}
  function looper(buf,dest){
    const out=ctx.createGain();out.gain.value=0;out.connect(dest);
    const d=buf.duration,x=Math.min(XF,d/4);let srcs=[],timer=null,dead=false;
    function one(when,first){
      const s=ctx.createBufferSource(),g=ctx.createGain();s.buffer=buf;s.connect(g).connect(out);
      if(first)g.gain.setValueAtTime(1,when);else g.gain.setValueCurveAtTime(UP,when,x);
      g.gain.setValueCurveAtTime(DOWN,when+d-x,x);
      s.start(when);s.stop(when+d+.05);srcs.push(s);s.onended=()=>{srcs=srcs.filter(q=>q!==s);try{g.disconnect()}catch(e){}};
      const next=when+d-x;
      timer=setTimeout(()=>{if(!dead)one(next,false)},Math.max(0,(next-ctx.currentTime-2)*1000));
    }
    const t=ctx.currentTime+.05;
    one(t,true);
    out.gain.setValueAtTime(0,t);out.gain.linearRampToValueAtTime(1,t+XF);
    return {stop(){
      if(dead)return;dead=true;clearTimeout(timer);
      const t=ctx.currentTime;out.gain.cancelScheduledValues(t);out.gain.setValueAtTime(out.gain.value,t);out.gain.linearRampToValueAtTime(0,t+XF);
      setTimeout(()=>{srcs.forEach(s=>{try{s.stop()}catch(e){}});try{out.disconnect()}catch(e){}},XF*1000+200);
    }};
  }
  function fade(l){if(l.cur){l.cur.stop();l.cur=null}}
  async function play(k,n){
    const l=L[k],tok=++l.tok,dest=gainOf(l);
    let buf;try{buf=await load(l.file(n))}catch(e){fade(l);return}
    if(tok!==l.tok||!soundOn)return;
    fade(l);l.cur=looper(buf,dest);l.scene=n;
  }
  // substitui o som sintetizado antigo: index.html chama ambient(n) ao trocar de cena e fadeCurrent() ao desligar
  ambient=function(n){if(!ctx)return;play('mus',n);play('amb',n)};
  fadeCurrent=function(){for(const k in L){L[k].tok++;fade(L[k])}};
  window.marzSom=L;

  // ───── controles no popover de som da mesa ─────
  function setLayer(k){
    const l=L[k];put(`marz.som.${k}.vol`,l.vol);put(`marz.som.${k}.on`,l.on?1:0);
    if(l.gain)l.gain.gain.setTargetAtTime(level(l),ctx.currentTime,.15);
    const row=document.querySelector(`.sndRow[data-k="${k}"]`);if(!row)return;
    const b=row.querySelector('button'),r=row.querySelector('input'),s=row.querySelector('span');
    b.setAttribute('aria-pressed',l.on);b.classList.toggle('off',!l.on);b.title=(l.on?'Desligar ':'Ligar ')+l.name.toLowerCase();
    r.value=l.vol;r.style.setProperty('--v',l.vol+'%');r.disabled=!l.on;s.textContent=l.vol+'%';
  }
  function build(){
    const host=document.getElementById('sndPop')||document.getElementById('volume')?.parentElement;
    if(!host||host.querySelector('.sndRows'))return;
    const box=document.createElement('div');box.className='sndRows';
    for(const k of ['mus','amb']){
      const row=document.createElement('div');row.className='sndRow';row.dataset.k=k;
      const b=document.createElement('button');b.type='button';b.textContent=L[k].name;
      const r=document.createElement('input');r.type='range';r.min=0;r.max=100;r.setAttribute('aria-label','Volume da '+L[k].name.toLowerCase());
      const s=document.createElement('span');
      b.onclick=e=>{e.stopPropagation();L[k].on=!L[k].on;setLayer(k)};
      r.oninput=()=>{L[k].vol=+r.value;setLayer(k)};
      row.append(b,r,s);box.append(row);
    }
    host.append(box);
    const css=document.createElement('style');css.textContent=`
      #app #sndPop{flex-wrap:wrap;width:360px;row-gap:8px}
      .sndRows{flex-basis:100%;display:grid;gap:6px;padding-top:8px;border-top:1px solid #4a2e1233}
      .sndRow{display:grid;grid-template-columns:96px 1fr 48px;align-items:center;gap:10px}
      .sndRow button{font:600 16px/1 'Alegreya Sans',sans-serif;color:#4a2e12;background:#4a2e1214;border:1px solid #4a2e1255;border-radius:999px;padding:6px 10px;cursor:pointer}
      .sndRow button.off{opacity:.5;text-decoration:line-through}
      .sndRow input[type=range]{width:100%!important}
      .sndRow input:disabled{opacity:.4}
      .sndRow span{font-size:16px;color:#4a2e12;text-align:right}`;
    document.head.append(css);
    setLayer('mus');setLayer('amb');
  }
  if(document.readyState==='complete')build();else addEventListener('load',build);
  setTimeout(build,1500);
})();
