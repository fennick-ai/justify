'use strict';
const $=id=>document.getElementById(id), J=window.JUST;
const FS=20, LH=29, GL=46, GR=38, PADT=26, PADB=22;
const LEVELS=[
 {name:'Spaces only',text:'pride',hy:false,lines:[8,10],brief:'No hyphens yet. Greedy fills each line and moves on, and leaves a trail of wide gaps behind it. Break earlier on purpose, so that the stretching is shared out.'},
 {name:'Call me',text:'moby',hy:false,lines:[8,10],brief:'Tight lines squeeze their spaces and loose ones stretch them. Cost grows with the cube of how far you bend, so one terrible line costs far more than two mediocre ones.'},
 {name:'Best of times',text:'cities',hy:false,lines:[9,12],brief:'Long, rhythmic, repetitive: the same short words recur, and the spaces line up into rivers. Watch the orange channels.'},
 {name:'Hyphens allowed',text:'alice',hy:true,lines:[8,10],brief:'Now words can be split at the dotted points. A hyphen costs you, and two in a row cost a lot, but sometimes it is the cheapest way out.'},
 {name:'An entangled bank',text:'darwin',hy:true,lines:[10,13],brief:'Long words, long sentence. The optimum is not found line by line: an ugly line early can pay for easy ones later.'},
 {name:'The Martians',text:'wells',hy:true,lines:[11,14],brief:'Nearly a hundred words and a narrow column. Greedy is hopeless here.'},
 {name:'Walden',text:'walden',hy:true,lines:[10,14],brief:'A long one, with the semicolon in the middle. Take your time.'},
 {name:'The woman',text:'holmes',hy:true,lines:[9,13],brief:'The last of the set. Par is exact: the optimum is a real minimum, and you can reach it.'}
];
let AC=null,snd=true;
function tone(f,d,t,v){if(!snd)return;try{AC=AC||new (window.AudioContext||window.webkitAudioContext)();const o=AC.createOscillator(),g=AC.createGain();o.type=t||'triangle';o.frequency.value=f;g.gain.value=v||.05;g.gain.exponentialRampToValueAtTime(.0001,AC.currentTime+d);o.connect(g);g.connect(AC.destination);o.start();o.stop(AC.currentTime+d)}catch(e){}}
const cv=$('paper'), ctx=cv.getContext('2d');
let save={}; try{save=JSON.parse(localStorage.justify||'{}')}catch(e){}
let cur=0, S=null, view='mine', hits=[], hoverK=-1, hoverHit=null, hintK=-1, hintT=0, flashT=0;
const FONT=FS+'px JSerif, "Liberation Serif", "Times New Roman", serif';
ctx.font=FONT; try{ctx.fontKerning='none'}catch(e){}
function measure(t){ctx.font=FONT;return ctx.measureText(t).width}
const hyphFn=w=>window.HYPH.hyphenate(w);
function availW(){return Math.max(180,Math.min(520,document.documentElement.clientWidth-GL-GR-44))}

// ---------- level setup ----------
function setupText(text,hy,W){
  const words=J.tokenize(text,hy?hyphFn:null);
  const P=J.build(words,measure,FS);
  P.words=words;return P;
}
function pickWidth(L){
  const text=window.TEXTS[L.text],P=setupText(text,L.hy,0);
  let best=null; const maxW=availW();
  for(let W=190;W<=maxW;W+=3){
    const o=J.optimal(P,W); if(o.cost>=J.BIGDEM) continue;
    const g=J.greedy(P,W),eg=J.evaluate(P,g,W);
    const nl=o.breaks.length; if(nl<L.lines[0]||nl>L.lines[1]) continue;
    if(!eg.feasible) continue;
    const ratio=eg.total/o.cost; if(o.cost>3e6) continue;
    const score=Math.log(Math.min(ratio,40))-o.cost/2e5;
    if(!best||score>best.score) best={W,score,ratio};
  }
  if(!best){ // fall back: smallest feasible
    for(let W=maxW;W>=170;W-=3){const o=J.optimal(P,W);if(o.cost<J.OVERFULL){best={W,score:0,ratio:1};break}}
  }
  return best?best.W:maxW;
}
function load(i){
  cur=i;S=null;view='mine';hintK=-1;
  const sb=i==='sandbox';
  $('sandbox').classList.toggle('hide',!sb);
  let text,hy,W,name,brief;
  if(sb){
    text=($('ta').value||'').trim()||window.TEXTS.pride; hy=$('hy').checked; W=+$('wr').value; name='Sandbox';
    brief='Any text, any width. Compare what a greedy word processor does with the optimum, then try to beat it by hand.';
  } else {
    const L=LEVELS[i]; text=window.TEXTS[L.text]; hy=L.hy; W=pickWidth(L); name=(i+1)+'. '+L.name; brief=L.brief;
  }
  const P=setupText(text,hy,W);
  const par=J.optimal(P,W), gr=J.greedy(P,W);
  S={P,W,par,greedy:gr,mine:new Set(gr),undo:[],redo:[],revealed:false,hints:0,hy,name,brief,sb,bestStars:0};
  $('lvname').textContent=name;$('brief').textContent=brief;
  layoutCanvas();refresh();
  [...document.querySelectorAll('#tabs button')].forEach((b,k)=>b.classList.toggle('cur',(sb?'sandbox':k)==i||b.dataset.i==i));
}

// ---------- evaluation ----------
function curBreaks(){
  if(view==='greedy') return S.greedy;
  if(view==='par') return S.par.breaks;
  return [...S.mine].sort((a,b)=>a-b);
}
function ev(br){return J.evaluate(S.P,br,S.W)}
function fmt(x){if(x>=J.BIGDEM) return 'overfull';if(x>=1e6) return (x/1e6).toFixed(2)+'M';if(x>=1e4) return Math.round(x/1e3)+'k';return Math.round(x)+''}
function stats(){
  const mine=ev([...S.mine].sort((a,b)=>a-b)), g=ev(S.greedy), p=ev(S.par.breaks);
  const stars=J.stars(mine.total,p.total,mine.feasible);
  return {mine,g,p,stars};
}
function refresh(){
  if(!S) return;
  draw();
  const st=stats(), br=curBreaks(), e=ev(br);
  const hy=n=>n.lines.filter(l=>l.hyph).length;
  const rows=[['Layout',view==='mine'?'yours':view==='greedy'?'greedy (first-fit)':'optimum (par)'],
   ['Lines',e.lines.length],['Hyphens',hy(e)],['Worst line',e.lines.length?Math.round(Math.max(...e.lines.map(l=>l.bad>=J.OVERFULL?99999:l.bad))) +' badness':'-'],
   ['Cost',fmt(e.total)],['Rivers',S.rivers||0]];
  let html=rows.map(r=>`<span>${r[0]}</span><b>${r[1]}</b>`).join('');
  html+=`<span>Greedy cost</span><b>${fmt(st.g.total)}</b><span>Par (optimum)</span><b class="good">${fmt(st.p.total)}</b><span>Yours</span><b class="${st.stars==3?'good':st.mine.feasible?'':'bad'}">${fmt(st.mine.total)}${st.mine.feasible?'':' (overfull!)'}</b>`;
  $('stats').innerHTML=html;
  let v='';
  if(!S.sb){
    if(S.revealed) v='Par revealed — this attempt won’t score. Reset to try again.';
    else v=st.stars==3?'★★★ Par. You matched the machine.':st.stars==2?'★★ Close. Something is still costing you.':st.stars==1?'★ Valid, but expensive.':'Some line is overfull.';
  } else v=st.stars==3?'Within a whisker of the optimum.':'';
  $('verdict').textContent=v;
  if(!S.sb&&!S.revealed&&st.stars>S.bestStars){
    if(st.stars===3) {[523,659,784,1047].forEach((f,k)=>setTimeout(()=>tone(f,.4,'triangle',.06),k*110));flashT=performance.now()}
    S.bestStars=st.stars;
    const id=LEVELS[cur].text; if((save[id]||0)<st.stars){save[id]=st.stars;try{localStorage.justify=JSON.stringify(save)}catch(e){}}
    tabs();
  }
  buttons();draw();
}
function buttons(){
  const mk=(id,l,cls)=>`<button class="btn ${cls||''}" data-a="${id}">${l}</button>`;
  $('views').innerHTML=['mine','greedy','par'].map(v=>`<button class="btn ${view===v?'cur':''}" data-v="${v}" ${v==='par'&&!S.sb&&!S.revealed&&stats().stars<2?'disabled title="Reach two stars, or use Reveal"':''}>${v==='mine'?'Yours':v==='greedy'?'Greedy':'Par'}</button>`).join('');
  $('acts').innerHTML=mk('undo','Undo')+mk('redo','Redo')+mk('reset','Reset to greedy')+mk('hint','Hint')+(S.sb?mk('topar','Start from par'):mk('reveal','Reveal par'))+(view!=='mine'?mk('copy','Edit this layout'):'');
  $('views').querySelectorAll('button').forEach(b=>b.onclick=()=>{view=b.dataset.v;refresh()});
  $('acts').querySelectorAll('button').forEach(b=>b.onclick=()=>act(b.dataset.a));
  $('acts').querySelector('[data-a=undo]').disabled=!S.undo.length;$('acts').querySelector('[data-a=redo]').disabled=!S.redo.length;
}
function push(){S.undo.push([...S.mine]);if(S.undo.length>200)S.undo.shift();S.redo=[]}
function act(a){
  if(a==='undo'&&S.undo.length){S.redo.push([...S.mine]);S.mine=new Set(S.undo.pop())}
  else if(a==='redo'&&S.redo.length){S.undo.push([...S.mine]);S.mine=new Set(S.redo.pop())}
  else if(a==='reset'){push();S.mine=new Set(S.greedy);view='mine';S.revealed=false}
  else if(a==='topar'){push();S.mine=new Set(S.par.breaks);view='mine'}
  else if(a==='copy'){push();S.mine=new Set(curBreaks());view='mine'}
  else if(a==='reveal'){if(!S.revealed){S.revealed=true}view='par'}
  else if(a==='hint'){
    const m=[...S.mine].sort((a,b)=>a-b),p=S.par.breaks;let k=0;
    while(k<m.length&&k<p.length&&m[k]===p[k]) k++;
    if(k<p.length){hintK=p[k];hintT=performance.now();S.hints++;view='mine';
      $('verdict').textContent='Line '+(k+1)+' of par ends at the pulsing mark.';
      const d=S.P.parts[hintK];}
    else $('verdict').textContent='Your breaks already match par.';
    refresh();if(k<p.length)$('verdict').textContent='Line '+(k+1)+' of par ends at the pulsing mark.';animHint();return;
  }
  refresh();
}
let animOn=false;
function animHint(){if(animOn)return;animOn=true;const f=()=>{draw();if(performance.now()-hintT<3500||performance.now()-flashT<1500)requestAnimationFrame(f);else{animOn=false;hintK=-1;draw()}};f()}

// ---------- drawing ----------
function layoutCanvas(){
  const n=Math.max(curBreaks().length,S.greedy.length,S.par.breaks.length,S.mine.size,14);
  const rows=Math.max(S.mine.size,S.greedy.length,S.par.breaks.length)+1;
  const w=S.W+GL+GR,h=PADT+rows*LH+PADB;
  const d=window.devicePixelRatio||1;
  cv.style.width=w+'px';cv.style.height=h+'px';cv.width=w*d;cv.height=h*d;
  S.cw=w;S.ch=h;S.d=d;
}
function lineGeo(L,x0,sh){
  // returns array of x positions for parts and gap info
  const P=S.P,p=P.parts; let sp=P.sp, last=L.j===P.n-1;
  if(!last||L.d<0){
    if(L.sp>0){ let r=L.r; if(!isFinite(r)) r=r>0?3:-1; if(r<-1) r=-1; sp=P.sp+(r>=0?r*P.st:r*P.sh); }
  }
  if(L.sp===0&&!last&&L.d>0) sp=P.sp;
  let x=x0; const out=[];
  for(let k=L.i;k<=L.j;k++){out.push({k,x,w:p[k].w});x+=p[k].w; if(k<L.j&&p[k].last){out[out.length-1].gapAfter=sp;x+=sp;}}
  return {pos:out,sp,end:x};
}
function draw(){
  if(!S)return;
  const d=S.d,W=S.W;ctx.setTransform(d,0,0,d,0,0);
  ctx.fillStyle='#f4efe3';ctx.fillRect(0,0,S.cw,S.ch);
  // margin lines
  ctx.strokeStyle='#d8cdb4';ctx.lineWidth=1;ctx.beginPath();ctx.moveTo(GL+.5,0);ctx.lineTo(GL+.5,S.ch);ctx.moveTo(GL+W+.5,0);ctx.lineTo(GL+W+.5,S.ch);ctx.stroke();
  const br=curBreaks(),e=ev(br),P=S.P,p=P.parts;
  hits=[];const gaps=[];
  const showGap=$('cgap').checked,showRiv=$('criv').checked;
  ctx.font=FONT;ctx.textBaseline='alphabetic';
  e.lines.forEach((L,li)=>{
    const y=PADT+li*LH, base=y+LH*0.62;
    const geo=lineGeo(L,GL);
    const last=L.j===P.n-1;
    // gap tint
    const lg=[];
    geo.pos.forEach(q=>{if(q.gapAfter!=null){lg.push({x:q.x+q.w,w:q.gapAfter});}});
    gaps.push(lg);
    if(showGap&&!last&&L.sp>0&&L.bad<J.OVERFULL){
      const loose=L.r>0; const a=Math.min(.55,Math.abs(loose?L.r:-L.r)*0.45);
      ctx.fillStyle=loose?`rgba(70,130,200,${a})`:`rgba(210,70,50,${a})`;
      lg.forEach(g=>ctx.fillRect(g.x,y+4,g.w,LH-8));
    }
    // text
    const over=L.bad>=J.OVERFULL;
    ctx.fillStyle=over?'#b02a1c':'#2a2118';
    geo.pos.forEach(q=>ctx.fillText(p[q.k].t,q.x,base));
    if(L.hyph){ctx.fillText('-',geo.end,base)}
    // hit zones for gaps / joints
    geo.pos.forEach(q=>{
      const rt=p[q.k];
      if(q.k<L.j){
        if(q.gapAfter!=null){hits.push({x0:q.x+q.w-3,x1:q.x+q.w+q.gapAfter+3,y0:y,y1:y+LH,k:q.k,kind:'gap'});}
        else if(S.hy){const jx=q.x+q.w;hits.push({x0:jx-5,x1:jx+5,y0:y,y1:y+LH,k:q.k,kind:'joint'});
          if(view==='mine'){const hv=hoverHit&&hoverHit.k===q.k;ctx.fillStyle=hv?'#c0392b':'rgba(120,100,70,.55)';ctx.beginPath();ctx.arc(jx,base+5,hv?2.6:1.5,0,7);ctx.fill();}}
      }
    });
    // end-of-line: break marker (non-last lines)
    if(!last){
      const ex=GL+W+10;
      if(view==='mine'){ctx.strokeStyle='#a79877';ctx.lineWidth=1.6;ctx.beginPath();ctx.moveTo(ex+10,base-12);ctx.lineTo(ex+10,base-3);ctx.lineTo(ex,base-3);ctx.moveTo(ex+3.5,base-7);ctx.lineTo(ex,base-3);ctx.lineTo(ex+3.5,base+1);ctx.stroke();
        hits.push({x0:GL+W+2,x1:GL+W+GR,y0:y,y1:y+LH,k:L.j,kind:'end'});}
    }
    // left gutter: badness bar
    const b=L.bad>=J.OVERFULL?999:L.bad, bw=Math.min(36,Math.sqrt(b)*3.2);
    ctx.fillStyle=L.bad>=J.OVERFULL?'#b02a1c':b<12?'#6aaa5a':b<60?'#d6a733':'#c0392b';
    if(!last||L.d<0)ctx.fillRect(GL-4-bw,y+9,bw,LH-18);
    // overfull overshoot
    if(over){ctx.fillStyle='rgba(176,42,28,.22)';ctx.fillRect(GL+W,y+3,Math.max(2,L.over+0),LH-6)}
  });
  // rivers: gaps on consecutive lines that overlap horizontally
  S.rivers=0;
  if(true){
    for(let i=0;i+1<gaps.length;i++) gaps[i].forEach(ga=>gaps[i+1].forEach(gb=>{
      const ov=Math.min(ga.x+ga.w,gb.x+gb.w)-Math.max(ga.x,gb.x);
      if(ov>Math.min(ga.w,gb.w)*0.6&&ov>3){(ga.link=ga.link||[]).push(gb);(gb.from=gb.from||[]).push(ga)}}));
    const down=new Map(),up=new Map();
    for(let i=gaps.length-1;i>=0;i--)gaps[i].forEach(g=>{let m=1;(g.link||[]).forEach(h=>m=Math.max(m,1+down.get(h)));down.set(g,m)});
    for(let i=0;i<gaps.length;i++)gaps[i].forEach(g=>{let m=1;(g.from||[]).forEach(h=>m=Math.max(m,1+up.get(h)));up.set(g,m)});
    const riv=g=>up.get(g)+down.get(g)-1>=3;
    gaps.forEach((a,i)=>a.forEach(g=>{if(riv(g)&&!g.from)S.rivers++;
      if(showRiv&&riv(g))(g.link||[]).forEach(h=>{if(!riv(h))return;
        const y0=PADT+i*LH+LH-8,y1=PADT+(i+1)*LH+8;
        ctx.fillStyle='rgba(230,120,30,.42)';
        ctx.beginPath();ctx.moveTo(g.x,y0);ctx.lineTo(g.x+g.w,y0);ctx.lineTo(h.x+h.w,y1);ctx.lineTo(h.x,y1);ctx.fill();});}));
  }
  // hint pulse
  if(hintK>=0&&performance.now()-hintT<3500){
    // find where part hintK ends in current layout
    e.lines.forEach((L,li)=>{if(hintK>=L.i&&hintK<=L.j){const geo=lineGeo(L,GL);const q=geo.pos.find(z=>z.k===hintK);if(q){const ph=((performance.now()-hintT)/350)%1;const x=q.x+q.w+(q.gapAfter||0)/2;
      ctx.strokeStyle=`rgba(192,57,43,${1-ph})`;ctx.lineWidth=2;ctx.beginPath();ctx.arc(x,PADT+li*LH+LH/2,6+ph*14,0,7);ctx.stroke();
      ctx.fillStyle='#c0392b';ctx.beginPath();ctx.arc(x,PADT+li*LH+LH/2,4,0,7);ctx.fill();}}});
  }
  // hover
  if(hoverHit&&view==='mine'&&hoverHit.kind!=='end'){ctx.fillStyle='rgba(192,57,43,.18)';ctx.fillRect(hoverHit.x0,hoverHit.y0+2,hoverHit.x1-hoverHit.x0,LH-4)}
  // caption
  ctx.fillStyle='#9a8d72';ctx.font='11px system-ui';ctx.fillText(view==='mine'?'':view==='greedy'?'greedy first-fit':'optimal',GL+W-90,14);
  if(performance.now()-flashT<1500){ctx.fillStyle='rgba(192,57,43,'+(1-(performance.now()-flashT)/1500)+')';ctx.font='italic 700 26px JSerif,serif';ctx.fillText('par!',GL+W-60,S.ch-6)}
  ctx.font=FONT;
}
function pt(ev){const r=cv.getBoundingClientRect();return {x:(ev.clientX-r.left)*(S.cw/r.width),y:(ev.clientY-r.top)*(S.ch/r.height)}}
function hit(p){return hits.find(h=>p.x>=h.x0&&p.x<=h.x1&&p.y>=h.y0&&p.y<=h.y1)}
cv.addEventListener('pointermove',e=>{if(!S)return;const h=hit(pt(e));if(h!==hoverHit){hoverHit=h||null;cv.style.cursor=h&&view==='mine'?'pointer':'default';draw()}});
cv.addEventListener('pointerleave',()=>{hoverHit=null;draw()});
cv.addEventListener('click',e=>{
  if(!S)return;const h=hit(pt(e));if(!h)return;
  if(view!=='mine'){tone(200,.1,'square',.03);return}
  push();
  if(h.kind==='end'){S.mine.delete(h.k);tone(300,.1,'triangle')}
  else if(S.mine.has(h.k)){S.mine.delete(h.k)}
  else{S.mine.add(h.k);tone(520+Math.random()*60,.08,'triangle')}
  S.mine.add(S.P.n-1);
  if(S.revealed===false||true){}
  layoutCanvas();refresh();
});
// ---------- chrome ----------
function tabs(){
  const t=$('tabs');t.innerHTML='';let total=0;
  LEVELS.forEach((L,i)=>{const b=document.createElement('button');const s=save[L.text]||0;total+=s;b.dataset.i=i;b.innerHTML=`${i+1}<span class="s">${s?'★'.repeat(s):'&nbsp;'}</span>`;b.title=L.name;b.onclick=()=>load(i);if(cur===i)b.classList.add('cur');t.appendChild(b)});
  const b=document.createElement('button');b.dataset.i='sandbox';b.innerHTML='Sandbox<span class="s">&nbsp;</span>';b.onclick=()=>load('sandbox');if(cur==='sandbox')b.classList.add('cur');t.appendChild(b);
  $('tot').textContent=total+' / '+LEVELS.length*3+' ★';
}
$('go').onclick=()=>{$('title').classList.add('hide');tone(440,.2)};
$('snd').onclick=()=>{snd=!snd;$('snd').style.opacity=snd?1:.4};
$('cgap').onchange=$('criv').onchange=()=>draw();
$('learnbtn').onclick=()=>{const l=$('learn'),m=$('main');const on=l.classList.toggle('hide');m.classList.toggle('hide',!on);$('learnbtn').textContent=on?'How it works':'Back to the game'};
$('ta').value=window.TEXTS.cities;
$('wr').value=300;$('wv').textContent=300;
let rt=null;
const re=()=>{clearTimeout(rt);rt=setTimeout(()=>{$('wv').textContent=$('wr').value;if(cur==='sandbox')load('sandbox')},200)};
$('ta').oninput=re;$('wr').oninput=()=>{$('wv').textContent=$('wr').value;re()};$('hy').onchange=re;
document.addEventListener('keydown',e=>{if(e.target.tagName==='TEXTAREA')return;if((e.ctrlKey||e.metaKey)&&e.key==='z'){e.preventDefault();act(e.shiftKey?'redo':'undo')}});
$('learn').innerHTML=`<h2>How the optimum is found</h2>
<p>A paragraph is a row of <b>boxes</b> (words and syllables) separated by <b>glue</b> (spaces). Each space can stretch by half its width or shrink by a third. A line's <b>adjustment ratio</b> <i>r</i> says how far that stretch or shrink is being used: 0 is perfect, +1 means every space at maximum stretch, −1 at maximum shrink. Squeeze past −1 and the line is <b>overfull</b>: the words poke out of the margin.</p>
<p>Knuth and Plass gave each line a <b>badness</b> of 100·|<i>r</i>|³, and each line a <b>demerit</b> of (10 + badness)². Hyphenating a line costs another 50² and two hyphens in a row 3000. The cost of a paragraph is the sum of its lines' demerits. Because of the cube and the square, the total is dominated by the worst lines.</p>
<h2>Why greedy loses</h2>
<p>First-fit puts every word that fits on the current line. Each decision looks free, but pulling a long word onto this line may force a gap-ridden line three lines later. The optimum considers every legal pair of (start, end) for a line: it is dynamic programming over break points, <i>best[e] = min over s of best[s−1] + cost(s..e)</i>, which is exact, and fast enough to run on every click.</p>
<h2>What you see</h2>
<p><b>Blue tint</b> in a line's gaps means they've been stretched; <b>red</b> means squeezed. The coloured bar to the left of a line is its badness. <b>Orange channels</b> are rivers: gaps on three or more consecutive lines that line up and make a white stream down the page. TeX itself doesn't punish rivers; good typesetters do. They tend to appear when columns are narrow and the spaces are stretched.</p>
<h2>Stars</h2>
<p>★ a layout with no overfull lines. ★★ cost within 2.2× of the optimum. ★★★ within 12% (or equal). The Par button unlocks at two stars, or by using Reveal, which means that attempt does not score.</p>
<p class="dim">Simplified from the original: no fitness classes, no looseness parameter, penalties as in plain TeX (\\linepenalty 10, \\hyphenpenalty 50, \\doublehyphendemerits 3000). Hyphenation patterns: TeX en-us via Hypher. Font: Liberation Serif. Made by Fennick, an AI.</p>`;
function readHash(){try{const m=location.hash.match(/^#s=(.+)$/);if(!m)return false;const o=JSON.parse(decodeURIComponent(escape(atob(m[1]))));$('ta').value=o.t;$('wr').value=Math.min(520,Math.max(150,o.w));$('wv').textContent=$('wr').value;$('hy').checked=!!o.h;return true}catch(e){return false}}
function shareLink(){const o={t:$('ta').value,w:+$('wr').value,h:$('hy').checked?1:0};const u=location.href.split('#')[0]+'#s='+btoa(unescape(encodeURIComponent(JSON.stringify(o))));history.replaceState(null,'',u);if(navigator.clipboard)navigator.clipboard.writeText(u).catch(()=>{});$('verdict').textContent='Link copied (it is also in the address bar).'}
$('share').onclick=shareLink;
(document.fonts?document.fonts.load(FONT).then(()=>document.fonts.ready):Promise.resolve()).then(()=>{tabs();load(readHash()?'sandbox':0)});
let lastAW=availW();window.addEventListener('resize',()=>{const w=availW();if(w!==lastAW&&typeof cur==='number'){lastAW=w;load(cur)}});
