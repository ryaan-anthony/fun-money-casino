(async()=>{
const $=s=>document.querySelector(s),$$=s=>[...document.querySelectorAll(s)],sleep=ms=>new Promise(r=>setTimeout(r,ms));
const usd=n=>(n<0?'−$':'$')+Math.abs(Math.round(n)).toLocaleString('en-US');
const sgn=n=>n>0?'+'+usd(n):usd(n);
const short=n=>n>=1e6?+(n/1e6).toFixed(1)+'M':n>=1e4?Math.floor(n/1e3)+'K':n>=1e3?+(n/1e3).toFixed(1)+'K':''+n;
const GAMES={slots:['Slots','#0e6f78'],bj:['Blackjack','#0d6b4b'],poker:['Poker','#5a1b4c'],roul:['Roulette','#5f2817'],craps:['Craps','#12508c'],bau:['Bầu Cua','#c22a1c']};
const AREAS={...GAMES,lobby:['','#7d0f2c'],atm:['','#0e6f78'],ledger:['Ledger','#7d0f2c']};

// ---------- Wallet: everything lives on this device ----------
const KEY='funmoney1',fresh=()=>({bal:200,atm:0,trips:0,hist:[200],peak:200,best:0,g:{},risk:{},mute:false,sb:10,bl:0});
// In the installed app the balance is also kept in the phone's own app storage, which the system never clears by itself
const native=window.Capacitor?.isNativePlatform?.()?window.Capacitor.Plugins:null;
let S;try{S=JSON.parse(localStorage.getItem(KEY))}catch{}
if(!S&&native?.Preferences)try{S=JSON.parse((await native.Preferences.get({key:KEY})).value)}catch{}
S=Object.assign(fresh(),S||window.claude?.hot?.data?.S||{});
for(const k in S.risk)S.bal+=S.risk[k]; S.risk={}; // chips left on a table when the app closed come back
function save(){const v=JSON.stringify(S);try{localStorage.setItem(KEY,v)}catch{}native?.Preferences?.set({key:KEY,value:v}).catch(()=>{})}
window.claude?.hot?.snapshot?.(()=>({S}));
const worth=()=>S.bal+Object.values(S.risk).reduce((a,b)=>a+b,0);
let shown=S.bal,balT;
function drawBal(){const el=$('#bal'),from=shown,to=S.bal,t0=performance.now();cancelAnimationFrame(balT);if(to>from){el.classList.remove('up');void el.offsetWidth;el.classList.add('up')}
  const f=t=>{const k=Math.min(1,(t-t0)/450);shown=k<1?Math.round(from+(to-from)*k):to;el.textContent=usd(shown);if(k<1)balT=requestAnimationFrame(f)};balT=requestAnimationFrame(f);
  racks()}
const W={
  bet(g,n){if(n>S.bal||n<=0)return false;S.bal-=n;S.risk[g]=(S.risk[g]||0)+n;save();drawBal();return true},
  back(g,n){S.bal+=n;S.risk[g]-=n;save();drawBal()},
  settle(g,stake,ret){S.risk[g]=Math.max(0,(S.risk[g]||0)-stake);S.bal+=ret;const r=S.g[g]??={net:0,n:0};r.net+=ret-stake;r.n++;
    S.best=Math.max(S.best,ret-stake);const w=worth();S.peak=Math.max(S.peak,w);S.hist.push(w);if(S.hist.length>600)S.hist=S.hist.filter((_,i)=>i%2===0||i>S.hist.length-40);
    save();drawBal();if(w<1)setTimeout(broke,1300)}
};
function broke(){if(worth()>=1||cur==='atm'||cur==='lobby'&&!$('#sheet').hidden)return;sheet(`<h2>You’re cleaned out</h2><p>Good thing there’s an ATM by the door.</p><div class="row"><button class="btn go" data-go="atm">Go to the ATM</button></div>`)}

// ---------- Sound ----------
let ac;const A=()=>{if(S.mute)return null;try{ac??=new (window.AudioContext||webkitAudioContext)();if(ac.state==='suspended')ac.resume()}catch{return null}return ac};
function tone(f,t=0,d=.12,type='sine',v=.12,to){const c=A();if(!c)return;const o=c.createOscillator(),g=c.createGain(),s=c.currentTime+t;o.type=type;o.frequency.setValueAtTime(f,s);if(to)o.frequency.exponentialRampToValueAtTime(to,s+d);g.gain.setValueAtTime(v,s);g.gain.exponentialRampToValueAtTime(.0008,s+d);o.connect(g).connect(c.destination);o.start(s);o.stop(s+d)}
let nb;function noise(t=0,d=.08,f=2500,v=.2,q=1){const c=A();if(!c)return;if(!nb){nb=c.createBuffer(1,c.sampleRate,c.sampleRate);const a=nb.getChannelData(0);for(let i=0;i<a.length;i++)a[i]=Math.random()*2-1}
  const s=c.createBufferSource(),b=c.createBiquadFilter(),g=c.createGain(),n=c.currentTime+t;s.buffer=nb;b.type='bandpass';b.frequency.value=f;b.Q.value=q;g.gain.setValueAtTime(v,n);g.gain.exponentialRampToValueAtTime(.0008,n+d);s.connect(b).connect(g).connect(c.destination);s.start(n,Math.random()*.5,d)}
const buzz=p=>{if(S.mute)return;const n=Array.isArray(p)?Math.max(...p):p;if(native?.Haptics)native.Haptics.impact({style:n<12?'LIGHT':n<20?'MEDIUM':'HEAVY'}).catch(()=>{});else try{navigator.vibrate?.(p)}catch{}};
const sfx={chip(){noise(0,.03,5200,.35,3);tone(2300,.012,.05,'triangle',.1);noise(.045,.03,4300,.2,3);buzz(8)},card(){noise(0,.09,3200,.2,.7)},
  stop(){noise(0,.05,420,.5,1);tone(150,0,.08,'square',.05);buzz(10)},tick(t=0){noise(t,.02,3800,.16,5)},
  dice(n=9){for(let i=0;i<n;i++)noise(i*.085+Math.random()*.03,.035,1500+Math.random()*1600,.38,4)},
  win(k=1){[523,659,784,1047,1319].slice(0,2+k).forEach((f,i)=>{tone(f,i*.085,.24,'triangle',.17);tone(f*2,i*.085,.14,'sine',.05)})},
  lose(){tone(220,0,.22,'triangle',.09,150)},push(){tone(440,0,.12,'triangle',.09)},
  star(n){tone(660+n*180,0,.4,'triangle',.16,900+n*220)},
  coins(){for(let i=0;i<16;i++)tone(1700+Math.random()*1500,i*.07,.1,'triangle',.07)},
  atm(){for(let i=0;i<9;i++)noise(i*.145,.11,700+i*30,.25,2);tone(1200,1.45,.12,'square',.05);tone(1600,1.6,.16,'square',.05)}};

// ---------- Big wins ----------
const fx=$('#fx'),fc=fx.getContext('2d');let coins=[],fxOn=false;const calm=matchMedia('(prefers-reduced-motion:reduce)').matches;
function rain(n){if(calm)return;const d=Math.min(2,devicePixelRatio||1),w=innerWidth,h=innerHeight;fx.width=w*d;fx.height=h*d;fc.setTransform(d,0,0,d,0,0);
  for(let i=0;i<n;i++)coins.push({x:w/2+(Math.random()-.5)*90,y:h*.5,vx:(Math.random()-.5)*11,vy:-6-Math.random()*12,a:Math.random()*6,s:.15+Math.random()*.2,r:8+Math.random()*8});
  if(!fxOn){fxOn=true;let l=performance.now();const f=t=>{const k=Math.min(3,(t-l)/16.7);l=t;fc.clearRect(0,0,w,h);coins=coins.filter(c=>c.y<h+30);
    for(const c of coins){c.vy+=.42*k;c.x+=c.vx*k;c.y+=c.vy*k;c.a+=c.s*k;const q=Math.max(.12,Math.abs(Math.cos(c.a)));fc.fillStyle='#a86a00';fc.beginPath();fc.ellipse(c.x+2,c.y+2,c.r*q,c.r,0,0,7);fc.fill();fc.fillStyle=q>.6?'#ffd23f':'#f0ae1a';fc.beginPath();fc.ellipse(c.x,c.y,c.r*q,c.r,0,0,7);fc.fill()}
    if(coins.length)requestAnimationFrame(f);else{fxOn=false;fc.clearRect(0,0,w,h)}};requestAnimationFrame(f)}}
let bigT;function party(net,stake){const m=net/Math.max(1,stake);sfx.win(m>=10?3:m>=2?2:1);if(m>=3){rain(Math.min(110,18+m*2));sfx.coins();buzz([30,40,60])}
  if(m>=10){const b=$('#big');b.innerHTML=`${m>=40?'Jackpot!':'Big win!'}<small>${usd(net)}</small>`;b.hidden=true;void b.offsetWidth;b.hidden=false;clearTimeout(bigT);bigT=setTimeout(()=>b.hidden=true,2300)}}

// ---------- Getting around ----------
let cur='lobby',toT;
function toast(m){const t=$('#toast');t.textContent=m;t.classList.add('on');clearTimeout(toT);toT=setTimeout(()=>t.classList.remove('on'),1700)}
function sheet(h){$('#sheet>div').innerHTML=h;$('#sheet').hidden=false}
const CARPET=`url("data:image/svg+xml,${encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" width="120" height="120" viewBox="0 0 120 120"><path fill="#7d0f2c" d="M0 0h120v120H0z"/><g fill="none" stroke-width="7"><g stroke="#a51d40"><circle cx="60" cy="60" r="50"/><circle cx="0" cy="0" r="50"/><circle cx="120" cy="0" r="50"/><circle cx="0" cy="120" r="50"/><circle cx="120" cy="120" r="50"/></g><g stroke="#14707a"><circle cx="60" cy="60" r="34"/><circle cx="0" cy="0" r="34"/><circle cx="120" cy="0" r="34"/><circle cx="0" cy="120" r="34"/><circle cx="120" cy="120" r="34"/></g></g><g fill="#e09a2c"><path d="M60 38l6 16 16 6-16 6-6 16-6-16-16-6 16-6z"/><path d="M0-22L6-6 22 0 6 6 0 22-6 6-22 0-6-6zM120-22l6 16 16 6-16 6-6 16-6-16-16-6 16-6zM0 98l6 16 16 6-16 6-6 16-6-16-16-6 16-6zM120 98l6 16 16 6-16 6-6 16-6-16-16-6 16-6z"/></g></svg>')}")`;
function go(id){cur=id;$$('.screen').forEach(s=>s.classList.toggle('on',s.id===id));const[a,c]=AREAS[id];document.body.style.background=id==='lobby'?`${c} ${CARPET} center top/120px`:c;
  $('#name').textContent=a;$('#name').className=id==='bau'?'vn':'';$('#back').hidden=id==='lobby';$('#help').hidden=!GAMES[id];$('#sheet').hidden=true;
  if(id==='ledger')ledger();if(id==='atm')atm();if(id==='roul')roul.draw();racks();if(GAMES[id]&&worth()<1)broke()}
document.addEventListener('click',e=>{const b=e.target.closest('[data-go]');if(b){sfx.chip();go(b.dataset.go)}else if(e.target.id==='sheet'||e.target.closest('[data-x]'))$('#sheet').hidden=true});
$('#back').onclick=()=>go('lobby');$('#bal').onclick=()=>go(cur==='ledger'?'lobby':'ledger');
const dl=a=>`<dl>${a.map(([x,y])=>`<dt>${x}</dt><dd>${y}</dd>`).join('')}</dl>`;
const HELP={
  slots:()=>`<p>Ten lines, left to right. Pays are times your bet for 3, 4 or 5 in a row.</p>`+dl([...Object.entries(SPAY).map(([k,v])=>[`<svg><use href="#s-${k}"/></svg>`,v.map(x=>x+'×').join(' &nbsp; ')]),['<svg><use href="#s-wild"/></svg>','Stands in for any fruit or 7'],['<svg><use href="#s-star"/></svg>3 or more',FREE+' free spins, wins doubled']]),
  bj:()=>`<p>Get closer to 21 than the dealer without going over.</p>`+dl([['Blackjack','3 to 2'],['Win','1 to 1'],['Insurance','2 to 1'],['Dealer','Stands on 17'],['Split','Up to 4 hands'],['Shoe','6 decks']]),
  poker:()=>`<p>No-limit Texas Hold’em against three regulars. Best five cards wins.</p>`+dl(HN.map((h,i)=>[h.replace(/^A /,'').replace(/^./,c=>c.toUpperCase()),['','Two alike','','','Five in order','Five of a suit','Three and two','',''][i]]).reverse()),
  roul:()=>`<p>One zero. Tap a line between numbers to cover two, or a corner to cover four.</p>`+dl([['One number','35 to 1'],['Two numbers','17 to 1'],['Four numbers','8 to 1'],['Dozen or column','2 to 1'],['Red, black, odd, even, high, low','1 to 1']]),
  craps:()=>`<p>Bet Pass and roll. 7 or 11 wins, 2, 3 or 12 loses. Anything else is the point: roll it again before a 7. Tap Pass again to add odds.</p>`+dl([['Pass, Don’t pass','1 to 1'],['Odds on 4 or 10','2 to 1'],['Odds on 5 or 9','3 to 2'],['Odds on 6 or 8','6 to 5'],['Place 4 or 10','9 to 5'],['Place 5 or 9','7 to 5'],['Place 6 or 8','7 to 6'],['Hard 6 or 8','9 to 1'],['Hard 4 or 10','7 to 1'],['Field','1 to 1, 2 pays double, 12 triple'],['Any 7','4 to 1'],['Any craps','7 to 1']])+`<p>Place and hard bets rest until there’s a point.</p>`,
  bau:()=>`<p>Bet on any picture. Three dice go under the bowl.</p>`+dl([['One die matches','1 to 1'],['Two match','2 to 1'],['All three','3 to 1']])};
$('#help').onclick=()=>sheet(`<h2${cur==='bau'?' style="font-family:var(--body);font-weight:900"':''}>${GAMES[cur][0]}</h2>${HELP[cur]()}<div class="row"><button class="btn go" data-x>Play</button></div>`);

// ---------- Chips ----------
const CH=[[1,'#7b8794'],[5,'#d92b3a'],[25,'#178a52'],[100,'#26262e'],[500,'#7a37a8'],[5000,'#e07a12']];let chip=5;
const chipEl=n=>`<span class="chip" style="--k:${[...CH].reverse().find(c=>n>=c[0])[1]}"><i>${short(n)}</i></span>`;
$$('.rack').forEach(r=>{r.innerHTML=CH.map(([v])=>`<button data-c="${v}" aria-label="$${v} chip">${chipEl(v)}</button>`).join('');r.onclick=e=>{const b=e.target.closest('button');if(!b)return;chip=+b.dataset.c;sfx.chip();racks();r.dispatchEvent(new CustomEvent('pick'))}});
function racks(){$$('.rack button').forEach(b=>{b.classList.toggle('on',+b.dataset.c===chip);b.disabled=+b.dataset.c>S.bal})}
function Bets(g,o){const b={},t={b,hist:[],last:null,lock:false,total:()=>Object.values(b).reduce((x,y)=>x+y,0),
  add(k,n){if(t.lock)return;const why=o.check?.(k);if(why)return toast(why);n??=Math.min(chip,S.bal);if(o.cap)n=Math.min(n,o.cap(k));if(n<=0)return S.bal?toast('That’s the most you can put there'):worth()<1?broke():toast('No chips left');
    if(!W.bet(g,n))return;b[k]=(b[k]||0)+n;t.hist.push([k,n]);sfx.chip();o.draw(k)},
  undo(){if(t.lock||!t.hist.length)return;const[k,n]=t.hist.pop();if(!b[k])return t.undo();b[k]-=n;if(!b[k])delete b[k];W.back(g,n);sfx.chip();o.draw()},
  clear(){if(t.lock)return;for(const k in b)if(!o.fixed?.(k)){W.back(g,b[k]);delete b[k]}t.hist=[];sfx.chip();o.draw()},
  repeat(){if(t.lock||!t.last)return;const e=Object.entries(t.last).filter(([k])=>!b[k]&&!o.check?.(k)),n=e.reduce((x,y)=>x+y[1],0);if(n>S.bal)return toast('Not enough for that again');for(const[k,v]of e){W.bet(g,v);b[k]=v;t.hist.push([k,v])}sfx.chip();o.draw()}};return t}
function bar(el,t,label,fn){el.innerHTML=`<button class="btn" data-a="undo">Undo</button><button class="btn" data-a="repeat">Repeat</button><button class="btn go" data-a="go" style="flex:1.7">${label}</button>`;
  el.onclick=e=>{const a=e.target.dataset.a;if(a==='go')fn();else if(a)t[a]()};
  return()=>{const q=a=>el.querySelector(`[data-a=${a}]`),any=t.total()>0;q('undo').disabled=t.lock||!t.hist.length;q('go').disabled=t.lock||!any;const r=q('repeat')||q('clear');if(any){r.textContent='Clear';r.dataset.a='clear';r.disabled=t.lock}}}
function barFix(el,t){const r=el.querySelector('[data-a=clear],[data-a=repeat]');if(!t.total()){r.textContent='Repeat';r.dataset.a='repeat';r.disabled=t.lock||!t.last}}
function say(el,m){el=$(el);el.textContent=m;el.classList.remove('pop');void el.offsetWidth;el.classList.add('pop')}

// ---------- Cards ----------
const cardHTML=c=>c<0?'':`<b>${RN[c>>2]}</b>${(c>>2)>8&&(c>>2)<12?'<svg class="cr"><use href="#crown"/></svg>':''}<svg><use href="#u${c&3}"/></svg>`;
function cards(el,cs){cs.forEach((c,i)=>{const o=el.children[i];if(o&&o._c===c){o.classList.remove('lose');return}const n=document.createElement('div');n._c=c;n.className='card '+(c<0?'back ':(c&3)===1||(c&3)===2?'r ':'')+(o?'turn':'deal');n.innerHTML=cardHTML(c);o?o.replaceWith(n):el.append(n)});while(el.children.length>cs.length)el.lastChild.remove()}

// ---------- Slots ----------
{
const BETS=[5,10,20,50,100,250,500,1000,2500],reels=$('#reels');let g=slotSpin(),busy=false,skip=false,auto=false,free=0,fwin=0;
reels.innerHTML='<div class="reel"><div class="strip"></div></div>'.repeat(5)+'<svg id="lines" preserveAspectRatio="none" viewBox="0 0 500 300"></svg>';
const strips=$$('.strip'),rs=$$('.reel'),cell=s=>`<div><svg><use href="#s-${s}"/></svg></div>`;
const size=()=>reels.style.setProperty('--h',(rs[0].clientHeight||70)/3+'px');
const ro=new ResizeObserver(size);ro.observe(reels);
const still=()=>strips.forEach((s,i)=>{s.style.transition='none';s.style.transform='none';s.innerHTML=g[i].map(cell).join('')});still();
const marq=(m,w)=>{const e=$('#marq');e.textContent=m;e.classList.remove('win');if(w){void e.offsetWidth;e.classList.add('win')}};
const draw=()=>{$('#samt').innerHTML=`${usd(S.sb)}<small>a spin</small>`;$('#sless').disabled=busy||free||S.sb===BETS[0];$('#smore').disabled=busy||free||S.sb===BETS.at(-1);$('#spin').textContent=busy?'Stop':free?`Free spin (${free})`:'Spin';$('#auto').classList.toggle('on',auto);$('#mach').classList.toggle('free',free>0)};
const step=d=>{S.sb=BETS[Math.max(0,Math.min(BETS.length-1,BETS.indexOf(S.sb)+d))];save();sfx.chip();draw()};
$('#sless').onclick=()=>step(-1);$('#smore').onclick=()=>step(1);
$('#auto').onclick=()=>{auto=!auto;draw();if(auto&&!busy)spin()};
$('#spin').onclick=()=>{if(busy){skip=true;return}spin()};
async function spin(){if(busy)return;const isFree=free>0,bet=S.sb;
  if(!isFree&&!W.bet('slots',bet)){auto=false;draw();return worth()<1?broke():toast(S.bal<5?'The lowest spin is $5':'Lower your bet')}
  busy=true;skip=false;if(isFree)free--;reels.classList.remove('show');$('#lines').innerHTML='';marq(isFree?'Wins doubled':'Good luck');draw();
  const old=g;g=slotSpin();const r=slotEval(g),H=rs[0].clientHeight/3;let at=0,stars=0;
  const wait=async ms=>{for(let e=performance.now()+ms;performance.now()<e&&!skip;)await sleep(Math.min(40,ms))};
  const stopAt=[];strips.forEach((s,i)=>{at+=i?230:620;if(stars>=2)at+=750;if(g[i].includes('star'))stars++;stopAt.push(at);const n=Math.round(at/45),fill=Array.from({length:n},()=>SYM[1+rnd(6)]);
    s.style.transition='none';s.innerHTML=[...g[i],...fill,...old[i]].map(cell).join('');s.style.transform=`translateY(${-(n+3)*H}px)`;void s.offsetWidth;s.style.transition=`transform ${at}ms cubic-bezier(.25,.4,.5,1.03)`;s.style.transform='none'});
  let t=0;stars=0;const tk=setInterval(()=>cur==='slots'&&sfx.tick(),75);
  for(let i=0;i<5;i++){if(stars>=2)rs[i].classList.add('hot');await wait(stopAt[i]-t);t=stopAt[i];if(skip){strips[i].style.transition='none';strips[i].style.transform='none'}rs[i].classList.remove('hot');sfx.stop();if(g[i].includes('star'))sfx.star(stars++)}
  clearInterval(tk);still();
  const ret=slotPay(bet,r,isFree);window.__last={game:'slots',grid:g,bet,free:isFree,ret};W.settle('slots',isFree?0:bet,ret);if(isFree)fwin+=ret;
  if(ret||r.free){reels.classList.add('show');for(const w of r.wins)for(let c=0;c<w.n;c++)strips[c].children[LINES[w.line][c]].classList.add('hit');
    if(r.free)g.forEach((col,c)=>col.forEach((s,k)=>s==='star'&&strips[c].children[k].classList.add('hit')));
    $('#lines').innerHTML=r.wins.map(w=>`<polyline points="${LINES[w.line].slice(0,w.n).map((y,c)=>`${c*100+50},${y*100+50}`)}"/>`).join('')}
  if(ret){marq(usd(ret)+'!',1);party(ret,bet)}else marq(isFree?'So close':'Spin again');
  if(r.free){if(!isFree)fwin=0;free+=r.free;await sleep(ret?1100:500);marq(`${r.free} free spins!`,1);sfx.win(3);rain(40)}
  else if(isFree&&!free){await sleep(ret?1200:500);marq(`Bonus paid ${usd(fwin)}`,1);if(fwin>=bet*10)party(fwin,bet)}
  busy=false;draw();if(auto||isFree&&free){await sleep(ret||r.free?1500:350);if(!busy&&(auto||free)&&(cur==='slots'))spin();else if(cur!=='slots'){auto=false;draw()}}}
draw();
}

// ---------- Blackjack ----------
{
const T='bj',G=new Blackjack();let b=0,last=0,busy=false;
const btns=x=>$('#bjb').innerHTML=x.map(([k,l,d,g])=>`<button class="btn${g?' go':''}" data-a="${k}" ${d?'disabled':''}>${l}</button>`).join('');
function draw(){const ph=G.phase,H=ph==='bet'?[]:G.H,D=ph==='bet'?[]:G.D;$('#spot').hidden=ph!=='bet';$('#bj .rack').style.visibility=ph==='bet'||ph==='done'?'':'hidden';
  $('#spot').innerHTML=b?chipEl(b).replace('style="','style="--z:72px;'):'Tap to bet';
  cards($('#dh'),G.hole&&D.length>1?[D[0],-1]:D);$('#dt').textContent=D.length?bjTotal(G.hole?[D[0]]:D).t:'';
  const hs=$('#hands');if(hs.children.length!==H.length)hs.innerHTML=H.map(()=>'<div><div class="hand"></div><span class="tot"></span><div style="display:flex;justify-content:center;align-items:center;gap:8px"><span class="bt"></span><span class="res"></span></div></div>').join('');hs.classList.toggle('multi',H.length>1);
  H.forEach((h,i)=>{const e=hs.children[i],t=bjTotal(h.c);e.className=ph==='play'&&i===G.a?'act':'';cards(e.querySelector('.hand'),h.c);e.querySelector('.tot').textContent=h.c.length?(t.soft&&t.t<21&&!h.done?`${t.t-10} or ${t.t}`:t.t):'';e.querySelector('.bt').innerHTML=chipEl(h.bet).replace('style="','style="--z:38px;');e.querySelector('.res').textContent=ph==='done'&&H.length>1?h.res:''});
  if(busy||ph==='deal'||ph==='dealer')btns([['','Stand',1],['','Hit',1,1]]);
  else if(ph==='bet')btns([['clear','Clear',!b],['deal','Deal',!b,1]]);
  else if(ph==='ins')btns([['noins','No thanks',0,1],['ins','Insure '+usd(G.insCost),!G.can('ins')||S.bal<G.insCost]]);
  else if(ph==='play'){const c=G.cost('dbl');btns([['stand','Stand'],['hit','Hit',0,1],['dbl','Double',!G.can('dbl')||S.bal<c],...(G.can('split')?[['split','Split',S.bal<c]]:[])])}
  else btns([['new','New bet'],['again','Deal '+usd(last),S.bal<last,1]])}
const reset=()=>{G.phase='bet';b=0;$('#bjsay').textContent='';$('#dh').innerHTML='';$('#hands').innerHTML=''};
$('#spot').onclick=()=>{if(busy||G.phase!=='bet')return;const n=Math.min(chip,S.bal);if(!n)return worth()<1?broke():0;W.bet(T,n);b+=n;sfx.chip();draw()};
$('#bj .rack').addEventListener('pick',()=>{if(G.phase==='done'){reset();draw()}});
async function deal(){busy=true;last=b;$('#bjsay').textContent='';$('#dh').innerHTML='';$('#hands').innerHTML='';G.start(b);b=0;
  for(let more=true;more;){more=G.dealNext();sfx.card();draw();await sleep(260)}
  busy=false;if(G.phase==='ins')say('#bjsay','Insurance?');after()}
async function after(){if(G.phase!=='dealer')return draw();busy=true;draw();await sleep(480);G.hole=false;draw();sfx.card();await sleep(500);
  while(G.dealerNext()){sfx.card();draw();await sleep(600)}
  const st=G.stake,ret=G.ret,n=ret-st,d=bjTotal(G.D).t,one=G.H.length===1&&G.H[0].res;window.__last={game:'bj',D:G.D,H:G.H,st,ret};W.settle(T,st,ret);busy=false;
  say('#bjsay',n>0?(one==='Blackjack'?'Blackjack! ':'You win ')+usd(n):n<0?(isBJ(G.D)?'Dealer blackjack':one==='Bust'?'Bust':G.H.length>1||d>21?'Lost '+usd(-n):'Dealer wins'):'Push');
  n>0?party(n,st):n<0?sfx.lose():sfx.push();draw()}
$('#bjb').onclick=e=>{const k=e.target.dataset.a;if(!k||busy)return;
  if(k==='clear'){W.back(T,b);b=0;sfx.chip();draw()}else if(k==='deal'){if(b)deal()}else if(k==='new'){reset();draw()}
  else if(k==='again'){if(W.bet(T,last)){reset();b=last;deal()}}
  else if(G.can(k)){const c=G.cost(k);if(c&&!W.bet(T,c))return;c?sfx.chip():0;const ins=G.phase==='ins';G.act(k);if(k!=='stand'&&!ins)sfx.card();if(k==='split')$('#hands').innerHTML='';$('#bjsay').textContent=ins&&G.phase==='play'?'No dealer blackjack':'';after()}};
draw();
}

// ---------- Hold'em ----------
{
const face=(hair,skin,extra)=>`<svg class="face" viewBox="0 0 60 60" style="border-radius:50%"><path d="M8 62c2-14 12-18 22-18s20 4 22 18z" fill="${extra.top}"/><circle cx="30" cy="29" r="15" fill="${skin}"/>${hair}<circle cx="24.500" cy="30" r="2.200" fill="#2a0d12"/><circle cx="35.500" cy="30" r="2.200" fill="#2a0d12"/>${extra.f}</svg>`;
const REG=[
 {n:'Dot',c:'#e9a13b',sty:{agg:.35,bluff:.04,tight:.05},svg:face('<path d="M13 30c-4-18 8-23 17-23s21 5 17 23c-3-8-6-12-17-12s-14 4-17 12z" fill="#e8e4ee"/><circle cx="14" cy="32" r="6" fill="#e8e4ee"/><circle cx="46" cy="32" r="6" fill="#e8e4ee"/>','#f3c9a5',{top:'#d92f68',f:'<g fill="none" stroke="#14808a" stroke-width="2.200"><circle cx="24.500" cy="30" r="5.500"/><circle cx="35.500" cy="30" r="5.500"/></g><path d="M25 38c3 3 7 3 10 0" stroke="#a5132f" stroke-width="2.500" fill="none" stroke-linecap="round"/>'})},
 {n:'Lou',c:'#2c8a93',sty:{agg:.7,bluff:.13,tight:-.03},svg:face('<path d="M10 20h40l-4-3c-2-9-8-12-16-12s-14 3-16 12z" fill="#33211a"/><path d="M14 16h32v4H14z" fill="#d92b3a"/>','#c98a5c',{top:'#26262e',f:'<path d="M20 37c4-4 8-3 10-1 2-2 6-3 10 1-4 3-8 2-10 0-2 2-6 3-10 0z" fill="#33211a"/>'})},
 {n:'Mags',c:'#c9455f',sty:{agg:.55,bluff:.08,tight:.01},svg:face('<path d="M12 40c-4-22 4-32 18-32s22 10 18 32c-3-2-4-10-5-16-8 1-18-1-22-6-2 6-3 18-9 22z" fill="#5a2412"/>','#8f5a3a',{top:'#ffd23f',f:'<path d="M24 37c4 4 9 3 12-1" stroke="#fff" stroke-width="2.800" fill="none" stroke-linecap="round"/><circle cx="16" cy="38" r="2.500" fill="#ffd23f"/><circle cx="44" cy="38" r="2.500" fill="#ffd23f"/>'})}];
const BL=[[1,2],[5,10],[25,50]];let going=false,ask=null,ast,fast=false,sbb,bbb,cap=0;
const me={n:'You',get stack(){return S.bal},take(n){W.bet('poker',n)}},bots=REG.map(r=>({...r,stack:0,take(n){this.stack-=n}}));
$('#bots').innerHTML=bots.map(b=>`<div class="seat">${b.svg.replace('style="','style="--c:'+b.c+';')}<span class="dl" hidden>D</span><b>${b.n}</b><span class="st"></span><div class="hand"></div><span class="say2"></span></div>`).join('');
$('#me').insertAdjacentHTML('beforeend','<span class="dl" style="left:auto;right:4px" hidden>D</span>');
const P=new Poker([me,...bots],{
  async show(ev){draw();if(ev==='deal'){for(let i=0;i<4;i++)setTimeout(sfx.card,i*70);await sleep(500)}
    if(ev==='board'){sfx.card();await sleep(fast?120:650)}
    if(ev==='move'){const p=P.p.find(x=>x===P.lastP);sfx[/Check|Fold/.test(p?.say||'')?'tick':'chip']();await sleep(fast?40:320)}
    if(ev==='turn')P.lastP=P.p[P.turn]},
  async think(p,f){await sleep(fast?20:420+rnd(600));return f()},
  ask(st){ast=st;buzz(15);return new Promise(r=>{ask=r;window.__ask=st;$('#rng').min=st.min;$('#rng').max=st.max;$('#rng').step=1;$('#rng').value=st.min;raising=false;draw()})}});
let raising=false,done=false;
function draw(){const on=going||done;
  bots.forEach((b,i)=>{const e=$('#bots').children[i];e.classList.toggle('out',on&&!!b.fold);e.classList.toggle('turn',going&&P.turn===i+1);e.querySelector('.st').textContent=usd(b.stack);cards(e.querySelector('.hand'),on&&b.cards&&!b.fold?(b.show?b.cards:[-1,-1]):[]);
    e.querySelector('.say2').textContent=!on?'':done&&P.winners.includes(b)?'+'+usd(b.won-b.back):done&&b.show?hname(b.v).replace(/^A /,'').replace(/^./,c=>c.toUpperCase()):b.bet&&!b.fold?`${b.say||'In'} ${usd(b.bet)}`:b.say||'';e.querySelector('.dl').hidden=!on||P.btn!==i+1});
  $('#me .dl').hidden=!on||P.btn!==0;$('#me').classList.toggle('turn',!!ask);cards($('#mine'),on&&me.cards?me.cards:[]);$('#mine').style.opacity=on&&me.fold?.4:1;cards($('#board'),on?P.board||[]:[]);
  $('#pot').textContent=on&&P.pot?'Pot '+usd(P.pot):'';
  if(on){const v=me.cards&&P.board.length>2?hname(hv(me.cards.concat(P.board))):'';$('#mei').innerHTML=me.fold?'Folded':`${v}${me.bet?`<br>In for ${usd(me.bet)}`:''}`}else $('#mei').textContent='';
  $('#blinds').hidden=going;$('#blinds').innerHTML=BL.map(([s,b],i)=>`<button class="btn${S.bl===i?' on':''}" data-i="${i}">${usd(s)} / ${usd(b)}</button>`).join('');
  $('#raise').hidden=!(ask&&raising);
  const B=$('#pkb');if(!going)B.innerHTML='<button class="btn go" data-a="deal">Deal me in</button>';
  else if(!ask)B.innerHTML=`<button class="btn" disabled>${me.fold?'Watching':'Waiting'}</button>`;
  else{const v=+$('#rng').value,all=v>=ast.max;B.innerHTML=`<button class="btn" data-a="fold">${raising?'Back':'Fold'}</button>${raising?'':`<button class="btn" data-a="call">${ast.owe?'Call '+usd(ast.owe):'Check'}</button>`}<button class="btn go" data-a="raise" ${ast.canRaise?'':'disabled'}>${raising?(all?'All in ':ast.cur?'Raise to ':'Bet ')+usd(v):ast.cur?'Raise':'Bet'}</button>`;
    if(raising)$('#rpre').innerHTML=[['Min',ast.min],['½ pot',ast.cur+(ast.pot+ast.owe)/2],['Pot',ast.cur+ast.pot+ast.owe],['All in',ast.max]].map(([l,x])=>`<button class="btn" data-v="${Math.round(Math.max(ast.min,Math.min(ast.max,x)))}">${l}</button>`).join('')}}
$('#rpre').onclick=e=>{if(e.target.dataset.v){$('#rng').value=e.target.dataset.v;sfx.tick();draw()}};
$('#rng').oninput=()=>draw();
$('#blinds').onclick=e=>{const i=e.target.dataset.i;if(i!=null){S.bl=+i;save();sfx.chip();bots.forEach(b=>b.stack=0);seat();done=false;$('#psay').textContent='';draw()}};
const seat=()=>{const[s,b]=BL[S.bl];bots.forEach(x=>{if(x.stack<b*10)x.stack=b*(60+rnd(90))})};
$('#pkb').onclick=e=>{const k=e.target.dataset.a;if(k==='deal')return hand();if(!ask)return;
  if(k==='fold'&&raising){raising=false;return draw()}if(k==='raise'&&!raising){raising=true;return draw()}
  const r=ask,v=+$('#rng').value;ask=null;raising=false;if(k==='fold'){fast=true;sfx.card()}r({a:k,to:v})};
async function hand(){const[s,b]=BL[S.bl];if(going)return;if(S.bal<b)return worth()<1?broke():toast(`You need ${usd(b)} to sit here`);
  seat();going=true;done=false;fast=false;$('#psay').textContent='';$('#mine').innerHTML='';$('#board').innerHTML='';$$('#bots .hand').forEach(x=>x.innerHTML='');
  const sd=await P.hand(s,b);for(const x of bots)x.stack+=x.won;window.__last={game:'poker',put:me.put,won:me.won};W.settle('poker',me.put,me.won);const n=me.won-me.put,w=P.winners;going=false;done=true;
  $('#psay').textContent=w.includes(me)?(w.length>1?'Split pot':`You win ${usd(me.won-me.back)}`)+(sd?` with ${hname(me.v).toLowerCase()}`:''):`${w.map(x=>x.n).join(' and ')} ${w.length>1?'win':'wins'}`+(sd?` with ${hname(w[0].v).toLowerCase()}`:'');
  n>0?party(n,Math.max(me.put,b*2)):n<0&&sfx.lose();draw()}
seat();draw();$('#psay').textContent='There’s a seat open';
}

// ---------- Roulette ----------
const roul={};
{
const grid=$('#rg'),cx=(r,c,h=1,w=1)=>`grid-area:${r}/${c}/span ${h}/span ${w}`,O=[['low','1–18'],['even','Even'],['red','Red','R'],['black','Black','B'],['odd','Odd'],['high','19–36']];
grid.innerHTML=`<button data-k="n:0" class="G" style="${cx(1,3,1,3)}">0</button>`+O.map(([k,l,c],i)=>`<button class="v ${c||''}" data-k="${k}" style="${cx(2+i*2,1,2)}"><span>${l}</span></button>`).join('')+[1,2,3].map(i=>`<button class="v" data-k="d${i}" style="${cx(i*4-2,2,4)}"><span>${['1st','2nd','3rd'][i-1]} dozen</span></button>`).join('')+Array.from({length:36},(_,i)=>`<button class="${rcol(i+1)}" data-k="n:${i+1}" style="${cx(2+Math.floor(i/3),3+i%3)}">${i+1}</button>`).join('')+[1,2,3].map(i=>`<button data-k="c${i}" style="${cx(14,2+i)};font-size:13px">2 to 1</button>`).join('')+'<div id="rc"></div>';
const el=k=>grid.querySelector(`[data-k="${k}"]`),t=Bets('roul',{draw:k=>draw(k)});let hist=[],wa=0,quick=false;
const ctr=k=>{const g=grid.getBoundingClientRect(),es=k.startsWith('n:')?k.slice(2).split(',').map(n=>el('n:'+n)):[el(k)];const ns=es.map(e=>e.getBoundingClientRect());let x=0,y=0;ns.forEach(r=>{x+=r.left+r.width/2;y+=r.top+r.height/2});x/=ns.length;y/=ns.length;
  if(ns.length===2&&k.startsWith('n:0,')){x=ns[1].left+ns[1].width/2;y=ns[1].top}return[x-g.left-3,y-g.top-3]};
const upd=bar($('#rob'),t,'Spin',spin);
function draw(k){$('#rc').innerHTML=Object.entries(t.b).map(([x,v])=>{const[p,q]=ctr(x);return chipEl(v).replace('class="chip" style="',`class="chip${x===k?' land':''}" style="left:${p}px;top:${q}px;`)}).join('');upd();barFix($('#rob'),t)}
roul.draw=()=>draw();addEventListener('resize',()=>cur==='roul'&&draw());
grid.onclick=e=>{const b=e.target.closest('button');if(!b)return;grid.querySelectorAll('.hit').forEach(x=>x.classList.remove('hit'));let k=b.dataset.k;const n=+k.slice(2);
  if(k.startsWith('n:')&&n){const r=b.getBoundingClientRect(),x=e.clientX-r.left,y=e.clientY-r.top,tx=Math.min(13,r.width*.18),ty=Math.min(7,r.height*.22),c=(n-1)%3,w=Math.floor((n-1)/3);
    const h=e.detail===0?0:x<tx&&c>0?-1:x>r.width-tx&&c<2?1:0,v=e.detail===0?0:y<ty?-1:y>r.height-ty&&w<11?1:0;
    k='n:'+rtap(n,h,v)}
  t.add(k)};
const pol=(r,a)=>[r*Math.sin(a),-r*Math.cos(a)].map(v=>v.toFixed(2)).join(' ');
const wheelSVG=()=>{const s=Math.PI*2/37,C={R:'#cf2233',B:'#1c1718',G:'#12834f'};return `<circle r="148" fill="#7a3a1c"/><circle r="138" fill="#3a1a0d"/><circle r="124" fill="#e9c46a"/>`+RW.map((n,i)=>{const a=(i-.5)*s,b=(i+.5)*s;return `<path d="M${pol(121,a)}A121 121 0 0 1 ${pol(121,b)}L${pol(72,b)}A72 72 0 0 0 ${pol(72,a)}Z" fill="${C[rcol(n)]}" stroke="#e9c46a" stroke-width="1"/><text transform="rotate(${i*360/37}) translate(0 -106)" text-anchor="middle" font-family="Be Vietnam Pro,sans-serif" font-weight="900" font-size="12" fill="#fff">${n}</text>`}).join('')+`<circle r="72" fill="#9a5227"/><circle r="72" fill="none" stroke="#e9c46a" stroke-width="3"/><circle r="46" fill="#7a3a1c"/><g stroke="#e9c46a" stroke-width="7" stroke-linecap="round"><path d="M-34 0h68M0-34v68"/></g><circle r="13" fill="#ffe39a"/>`};
$('#wheel').innerHTML=wheelSVG();$('#miniwheel').innerHTML=`<g transform="scale(.5)">${wheelSVG()}<circle r="8" cx="52" cy="-72" fill="#fff"/></g>`;
const ball=(r,deg)=>{const a=deg*Math.PI/180,b=$('#ball');b.setAttribute('cx',r*Math.sin(a));b.setAttribute('cy',-r*Math.cos(a))};
$('#rw').onclick=()=>{if(quick==='done')$('#rw').hidden=true;else quick=true};
async function spin(){if(t.lock||!t.total())return;t.lock=true;draw();quick=false;t.last={...t.b};const n=wheelSpin(),pk=RW.indexOf(n)*360/37,T=calm?900:5200,w0=wa,w1=wa+300,dir=-1;$('#rsay').textContent='';$('#rw').hidden=false;
  await new Promise(res=>{let t0=performance.now(),lastA=0,tk=0;const f=now=>{let k=Math.min(1,(now-t0)/T);if(quick&&k<.8){t0=now-T*.8;k=.8}const e=1-(1-k)**2.4,w=w0+(w1-w0)*(1-(1-k)**1.6);
    $('#wheel').setAttribute('transform',`rotate(${w%360})`);const ang=w1+pk-dir*-1*(1-e)*360*7*-1*-1;const d=k<.62?0:(k-.62)/.38;let r=131-d*49;if(d>0&&d<1)r+=Math.abs(Math.sin(d*Math.PI*3.5))*16*(1-d);ball(r,k<1?ang:w1+pk);
    if(cur==='roul'&&Math.abs(ang-lastA)>(k<.6?90:24)&&now-tk>45){lastA=ang;tk=now;sfx.tick()}k<1?requestAnimationFrame(f):res()};requestAnimationFrame(f);
    if(document.hidden)setTimeout(res,T)});
  wa=w1%360;$('#wheel').setAttribute('transform',`rotate(${wa})`);ball(82,wa+pk);sfx.stop();
  const st=t.total(),ret=(window.__last={game:'roul',n,bets:{...t.b}},rpays(t.b,n)),name=`${n} ${{R:'red',B:'black',G:'green'}[rcol(n)]}`;W.settle('roul',st,ret);for(const k in t.b)delete t.b[k];t.hist=[];hist.unshift(n);hist.length=Math.min(hist.length,16);
  $('#hist').innerHTML=hist.map(x=>`<span class="${rcol(x)}">${x}</span>`).join('');const net=ret-st;say('#rsay',net>0?`${name}, +${usd(net)}`:name);net>0?party(net,st):sfx.lose();
  t.lock=false;draw();quick='done';setTimeout(()=>{if(quick==='done')$('#rw').hidden=true},net>0?2300:1500);el('n:'+n).classList.add('hit')}
draw();
}

// ---------- Dice ----------
const pip=n=>{const P={1:[[50,50]],2:[[27,27],[73,73]],3:[[27,27],[50,50],[73,73]],4:[[27,27],[73,27],[27,73],[73,73]],5:[[27,27],[73,27],[50,50],[27,73],[73,73]],6:[[27,24],[73,24],[27,50],[73,50],[27,76],[73,76]]};return `<svg viewBox="0 0 100 100">${P[n].map(([x,y])=>`<circle cx="${x}" cy="${y}" r="10" fill="#fff"/>`).join('')}</svg>`};
function dice(root,n,faceFn,init){const F=['','rotateY(90deg)','rotateX(90deg)','rotateX(-90deg)','rotateY(-90deg)','rotateY(180deg)'],R=[[0,0],[0,-90],[-90,0],[90,0],[0,90],[0,180]];
  root.innerHTML=`<div class="die"><div style="position:absolute;inset:0;transform-style:preserve-3d;transform:rotateX(-13deg) rotateY(15deg)"><div class="cube">${F.map((f,i)=>`<div class="f" style="transform:${f} translateZ(calc(var(--d,62px)/2))">${faceFn(i)}</div>`).join('')}</div></div></div>`.repeat(n);
  const ds=[...root.children],cs=ds.map(d=>d.querySelector('.cube')),turn=init.map(()=>0);
  const set=(v,toss)=>v.forEach((x,i)=>{if(toss){turn[i]++;ds[i].classList.remove('toss');void ds[i].offsetWidth;ds[i].classList.add('toss');ds[i].style.animationDelay=i*60+'ms'}const[a,b]=R[x],s=i%2?-1:1;cs[i].style.transform=`rotateX(${a+turn[i]*720*s}deg) rotateY(${b+turn[i]*720}deg)`});set(init);return set}
function chipsOn(root,b,k){root.querySelectorAll('.bx').forEach(e=>{e.querySelector('.chip')?.remove();const v=b[e.dataset.k];if(v)e.insertAdjacentHTML('beforeend',chipEl(v).replace('class="chip"',`class="chip${e.dataset.k===k?' land':''}"`))})}

// ---------- Craps ----------
{
let point=0;const set=dice($('#cd'),2,i=>pip(i+1),[2,3]),ct=$('#ct');$('#ctot').textContent='7';
const bx=(k,h,w=1,c='')=>`<button class="bx ${c}" data-k="${k}" style="grid-column:span ${w}">${h}</button>`;
ct.innerHTML=[4,5,6,8,9,10].map(n=>bx('p'+n,`<big>${n}</big><small>${{4:'9:5',5:'7:5',6:'7:6',8:'7:6',9:'7:5',10:'9:5'}[n]}</small>`)).join('')
 +[[4,'7'],[6,'9'],[8,'9'],[10,'7']].map(([n,p],i)=>bx('h'+n,`Hard ${n}<small>${p}:1</small>`,i<3?2:2)).join('')+bx('seven','Any 7<small>4:1</small>',2)+bx('craps','Any craps<small>7:1</small>',2)
 +bx('field','Field<small>2, 3, 4, 9, 10, 11, 12</small>',4,'wide')+bx('dont','Don’t pass',2,'wide')+bx('pass','<big>Pass line</big>',4,'wide')+bx('odds','Odds',2,'wide');
const t=Bets('craps',{draw:k=>draw(k),fixed:k=>point&&(k==='pass'),
  check:k=>crapsWhy(k,point,t.b),cap:k=>k==='odds'?oddsCap(t.b):Infinity});
const upd=bar($('#crb'),t,'Roll',roll);
function draw(k){chipsOn(ct,t.b,k);ct.querySelectorAll('.puck').forEach(e=>e.remove());const c=$('#cpuck');c.textContent=point?`Point is ${point}`:'Come-out roll';c.classList.toggle('on',!!point);if(point)ct.querySelector(`[data-k=p${point}]`).insertAdjacentHTML('beforeend','<span class="puck">On</span>');upd();barFix($('#crb'),t);
  if(point&&t.b.pass&&t.total()===t.b.pass)$('#crb [data-a=clear]').disabled=true;if(point&&!t.lock)$('#crb [data-a=go]').disabled=false} // with a point on, you can roll it out without betting
ct.onclick=e=>{const b=e.target.closest('.bx');if(!b)return;let k=b.dataset.k;if(k==='pass'&&point&&t.b.pass)k='odds';t.add(k)};
async function roll(){if(t.lock||!t.total()&&!point)return;t.lock=true;if(!point)t.last={...t.b};draw();$('#csay').textContent='';$('#ctot').textContent='';ct.querySelectorAll('.win').forEach(e=>e.classList.remove('win'));
  const d=[die(),die()];set(d.map(x=>x-1),true);sfx.dice();buzz([15,60,15,60,15]);await sleep(1220);
  const was=point,r=crapsRoll(t.b,point,...d);window.__last={game:'craps',d};point=r.point;let st=0,ret=0;for(const o of r.out){st+=o.stake;ret+=o.ret;if(o.stake)delete t.b[o.k];if(o.win)ct.querySelector(`[data-k=${o.k}]`).classList.add('win')}
  t.hist=[];$('#ctot').textContent=r.s;const net=ret-st;if(r.out.length)W.settle('craps',st,ret);
  const ev=!was&&point?`Point is ${point}`:was&&!point?(r.s===7?'Seven out':'Point made'):!was?(r.s===7||r.s===11?'Natural':'Craps'):d[0]===d[1]?`Hard ${r.s}`:'';
  say('#csay',[ev,net?sgn(net):''].filter(Boolean).join('  '));net>0?party(net,Math.max(st,1,...r.out.filter(o=>o.win).map(o=>t.b[o.k]||o.stake))):net<0?sfx.lose():sfx.push();t.lock=false;draw()}
draw();
}

// ---------- Bầu Cua ----------
{
const mat=$('#mat'),set=dice($('#bd'),3,i=>`<svg><use href="#b-${BAU[i][0]}" x="8%" y="8%" width="84%" height="84%"/></svg>`,[0,4,5]);
mat.innerHTML=BAU.map(([k,v,e])=>`<button class="bx" data-k="${k}"><svg><use href="#b-${k}"/></svg><span>${v} <small>${e}</small></span></button>`).join('');
const t=Bets('bau',{draw:k=>draw(k)}),upd=bar($('#bab'),t,'Shake',shake);
function draw(k){chipsOn(mat,t.b,k);upd();barFix($('#bab'),t)}
const wipe=()=>{mat.querySelectorAll('.mul').forEach(e=>e.remove());mat.querySelectorAll('.bx').forEach(e=>e.classList.remove('dim','win'))};
mat.onclick=e=>{const b=e.target.closest('.bx');if(b){if(!t.lock)wipe();t.add(b.dataset.k)}};
async function shake(){if(t.lock||!t.total())return;t.lock=true;t.last={...t.b};wipe();draw();$('#bsay').textContent='';const bowl=$('#bowl');bowl.classList.add('dn');sfx.card();await sleep(420);
  const d=bauRoll();sfx.dice(14);buzz([20,40,20,40,20,40,20]);await sleep(300);set(d,false);await sleep(1450);bowl.classList.remove('dn');sfx.card();await sleep(480);
  const st=t.total(),ret=bauRet(t.b,d);window.__last={game:'bau',d,bets:{...t.b}};mat.querySelectorAll('.bx').forEach(e=>{const n=d.filter(x=>BAU[x][0]===e.dataset.k).length;e.classList.add(n?'win':'dim');if(n)e.insertAdjacentHTML('beforeend',`<span class="mul">×${n}</span>`)});
  W.settle('bau',st,ret);const net=ret-st;say('#bsay',net>0?`You win ${usd(net)}`:net<0?`Lost ${usd(-net)}`:'Even');net>0?party(net,st):net<0?sfx.lose():sfx.push();for(const k in t.b)delete t.b[k];t.hist=[];t.lock=false;upd();barFix($('#bab'),t);mat.querySelectorAll('.bx .chip').forEach(c=>c.remove())}
draw();
}

// ---------- ATM ----------
let paying=0;
function atm(){const low=worth()<20;$('#abal').textContent=usd(S.bal);$('#wd').disabled=!low||paying;$('#amsg').textContent=paying===2?'Please take your cash':paying?'Counting your money':low?'Hello again. Need a hand?':'You have money. Go play!'}
$('#wd').onclick=async()=>{if(paying||worth()>=20)return;paying=1;atm();sfx.atm();$('#cash').classList.add('out');await sleep(1500);paying=2;atm()};
$('#cash').onclick=()=>{if(paying!==2)return;paying=0;S.bal+=200;S.atm+=200;S.trips++;S.hist.push(worth());save();drawBal();sfx.win(1);const c=$('#cash');c.style.transition='none';c.classList.remove('out');void c.offsetWidth;c.style.transition='';atm();$('#amsg').textContent=S.trips===1?'Good luck out there':`Visit number ${S.trips}. Good luck!`};

// ---------- Ledger ----------
function ledger(){const w=worth(),net=w-200-S.atm;$('#worth').textContent=usd(w);$('#ltxt').textContent=net>0?`You’re up ${usd(net)} on the house.`:net<0?`The house is up ${usd(-net)} on you.`:'Dead even with the house.';
  const svg=$('#lc'),W0=svg.clientWidth||340,H=svg.clientHeight||180,h=S.hist.length>1?S.hist:[...S.hist,...S.hist],mx=Math.max(250,...h)*1.08,x=i=>i/(h.length-1)*(W0-8)+4,y=v=>H-6-v/mx*(H-22),pts=h.map((v,i)=>`${x(i).toFixed(1)},${y(v).toFixed(1)}`),pi=h.indexOf(Math.max(...h));
  svg.setAttribute('viewBox',`0 0 ${W0} ${H}`);svg.innerHTML=`<polygon points="4,${H-6} ${pts.join(' ')} ${W0-4},${H-6}" fill="#e09a2c"/><polyline points="${pts.join(' ')}" fill="none" stroke="#ffd23f" stroke-width="4" stroke-linejoin="round"/><path d="M4 ${y(200)}H${W0-4}" stroke="#fff1d6" stroke-width="1.500" stroke-dasharray="4 5"/><circle cx="${x(h.length-1)}" cy="${y(h.at(-1))}" r="6" fill="#fff1d6"/>${h.length>2?`<text x="${Math.min(W0-60,Math.max(6,x(pi)-24))}" y="${Math.max(13,y(h[pi])-8)}" font-size="14" font-weight="700" fill="#fff1d6">${usd(h[pi])}</text>`:''}`;
  $('#lt').innerHTML=[[usd(S.peak),'Highest'],[usd(S.best),'Best win'],[S.trips,S.trips===1?'ATM trip':'ATM trips']].map(([a,b])=>`<div><b>${a}</b>${b}</div>`).join('');
  $('#lg').innerHTML=Object.entries(GAMES).map(([k,[n]])=>{const r=S.g[k]||{net:0,n:0};return `<div><span>${n}</span><span>${r.n?r.n.toLocaleString('en-US')+(r.n===1?' round':' rounds'):''}</span><b class="${r.net>0?'pl':r.net<0?'mi':''}">${r.n?sgn(r.net):'–'}</b></div>`}).join('');
  $('#snd').textContent=S.mute?'Sound off':'Sound on'}
$('#snd').onclick=()=>{S.mute=!S.mute;save();ledger();sfx.chip()};
$('#reset').onclick=()=>sheet('<h2>Start over?</h2><p>Back to $200, with a clean ledger.</p><div class="row"><button class="btn" data-x>Keep playing</button><button class="btn go" id="yes">Start over</button></div>');
$('#sheet').addEventListener('click',e=>{if(e.target.id==='yes'){const m=S.mute;S={...fresh(),mute:m};save();setTimeout(()=>location.reload(),150)}});

window.__casino={worth,state:()=>S}; // read by the screen tests
native?.App?.addListener('backButton',()=>{if(!$('#sheet').hidden)$('#sheet').hidden=true;else if(cur!=='lobby')go('lobby');else native.App.minimizeApp()});
document.addEventListener('visibilitychange',()=>{if(document.hidden){save();ac?.suspend?.()}else ac?.resume?.()});
save();drawBal();go('lobby');
})();
