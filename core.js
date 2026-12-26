// Knuth–Plass style paragraph breaking, simplified (no fitness classes, no looseness).
// Parts: words split at hyphenation points. Break k = line ends after part k.
(function(root){
'use strict';
const LINEPEN=10, HYPH=50, DOUBLEHYPH=3000, OVERFULL=1e6, BIGDEM=1e12;

// text -> words (each an array of syllable strings). hyph(word)->array of parts, or null.
function tokenize(text, hyph){
  const words=text.replace(/­/g,'').split(/\s+/).filter(Boolean);
  return words.map(w=>{
    if(!hyph) return [w];
    // split off leading/trailing punctuation so patterns see the letters only
    const m=w.match(/^([^A-Za-z]*)([A-Za-z]+)(.*)$/);
    if(!m||m[2].length<5) return [w];
    let ps=hyph(m[2]); if(!ps||ps.length<2) return [w];
    ps=ps.slice(); ps[0]=m[1]+ps[0]; ps[ps.length-1]+=m[3];
    return ps;
  });
}

function build(words, measure, fs){
  const parts=[];
  words.forEach((w,wi)=>w.forEach((t,pi)=>parts.push({t,w:measure(t),wi,pi,last:pi===w.length-1,first:pi===0})));
  const sp=0.3*fs;
  return {parts,sp,st:sp/2,sh:sp/3,hy:measure('-'),n:parts.length};
}

// evaluate a line holding parts i..j (inclusive) in a column of width W
function line(P,i,j,W,isLast){
  const p=P.parts; let nat=0,sp=0;
  for(let k=i;k<=j;k++){nat+=p[k].w; if(k<j&&p[k].last) sp++;}
  const hyph=!p[j].last; if(hyph) nat+=P.hy;
  nat+=sp*P.sp;
  const stretch=sp*P.st, shrink=sp*P.sh;
  let r, bad, over=0;
  const d=W-nat;
  if(isLast && d>=0){ r=0; bad=0; }
  else if(d>=0){ r= stretch>0? d/stretch : Infinity; bad=Math.min(10000,100*Math.pow(r,3)); if(!isFinite(bad)) bad=10000; }
  else { r= shrink>0? d/shrink : -Infinity; if(r<-1){over=-d-shrink; bad=OVERFULL+over*1000;} else bad=100*Math.pow(-r,3); }
  let dem=Math.pow(LINEPEN+bad,2);
  if(bad>=OVERFULL) dem=BIGDEM+over*1e6;
  if(hyph) dem+=HYPH*HYPH;
  return {i,j,nat,sp,stretch,shrink,r,bad,over,hyph,dem,d};
}

// cost of a set of breaks (sorted ascending, last = n-1)
function evaluate(P,breaks,W){
  const out=[]; let s=0,total=0,prevH=false;
  breaks.forEach((b,idx)=>{
    const L=line(P,s,b,W,b===P.n-1);
    if(L.hyph&&prevH) L.dem+=DOUBLEHYPH;
    if(idx===0&&0) {}
    prevH=L.hyph; total+=L.dem; out.push(L); s=b+1;
  });
  return {lines:out,total,feasible:out.every(l=>l.bad<OVERFULL)};
}

// optimal: DP over break positions. noHyph => breaks only at word ends.
function optimal(P,W){
  const n=P.n, p=P.parts;
  const best=new Array(n).fill(Infinity), from=new Array(n).fill(-2);
  // node s means "line starts at part s"; node 0 start. best[e] = best cost with a break after e.
  const isOk=k=>true;
  const startCost=(s)=>s===0?0:best[s-1];
  for(let e=0;e<n;e++){
    for(let s=e;s>=0;s--){
      if(s>0&&best[s-1]===Infinity) continue;
      // lines only start at word starts or after a hyphen; any break position s-1 valid
      let nat=0; // quick prune: overfull beyond shrink by a lot
      const L=line(P,s,e,W,e===n-1);
      if(L.bad>=OVERFULL && s<e && L.over>W) { /* wide overflow: still stop going further back */ break; }
      let c=L.dem;
      if(s>0){ const prevH=!p[s-1].last; if(L.hyph&&prevH) c+=DOUBLEHYPH; }
      const tot=(s===0?0:best[s-1])+c;
      if(tot<best[e]){best[e]=tot;from[e]=s-1;}
    }
  }
  const br=[]; let e=n-1; while(e>=0){br.push(e); e=from[e]; if(e===-1) break;}
  br.reverse();
  return {breaks:br,cost:best[n-1]};
}

// first-fit like a word processor: put as many parts on each line as will fit (allowing shrink).
function greedy(P,W){
  const n=P.n,p=P.parts,br=[]; let s=0;
  while(s<n){
    let e=s, lastOk=-1;
    for(let k=s;k<n;k++){
      const L=line(P,s,k,W,k===n-1);
      if(L.bad<OVERFULL){ lastOk=k; } else if(k>s) break;
    }
    e = lastOk>=0? lastOk : s;
    // prefer ending at a word end if the hyphen choice isn't allowed (parts all single => fine)
    br.push(e); s=e+1;
  }
  return br;
}

function stars(cost,par,feasible){
  if(!feasible) return 0;
  if(cost<=par*1.12) return 3;
  if(cost<=par*2.2) return 2;
  return 1;
}

const api={tokenize,build,line,evaluate,optimal,greedy,stars,LINEPEN,HYPH,OVERFULL,BIGDEM};
if(typeof module!=='undefined') module.exports=api; else root.JUST=api;
})(this);
