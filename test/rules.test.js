// Are the rules right, and is every game fair? Run with: npm test
// Exact odds come from going through every possible outcome. Simulations use wide limits (about 5 sigma), so a pass or fail is not luck.
const {test}=require('node:test'),assert=require('node:assert/strict'),E=require(process.env.ENGINE||'../game/engine.js');
const near=(a,b,tol,m)=>assert.ok(Math.abs(a-b)<=tol,`${m||''} got ${a}, expected ${b} ± ${tol}`);
const C=s=>s.split(' ').map(x=>E.RN.indexOf(x.slice(0,-1))*4+'shdc'.indexOf(x.slice(-1)));
const seeded=s=>()=>{s=(s+0x6D2B79F5)|0;let t=Math.imul(s^s>>>15,1|s);t=t+Math.imul(t^t>>>7,61|t)^t;return (t^t>>>14)>>>0};
const real=()=>{const b=new Uint32Array(4096);let i=4096;return()=>{if(i>=4096){crypto.getRandomValues(b);i=0}return b[i++]}};
const chi=(obs,exp)=>{const k=obs.length-1,x=obs.reduce((a,o,i)=>{const e=Array.isArray(exp)?exp[i]:exp;return a+(o-e)**2/e},0);return (x-k)/Math.sqrt(2*k)}; // roughly a z score
const fair=(obs,exp,m)=>{const z=chi(obs,exp);assert.ok(z<6,`${m}: uneven, z=${z.toFixed(1)}`)};

// ---------- Randomness ----------
test('every number is equally likely',()=>{for(const n of[2,3,6,13,37,52,1000]){const c=Array(n).fill(0),N=Math.max(3e5,n*600);for(let i=0;i<N;i++)c[E.rnd(n)]++;fair(c,N/n,'rnd '+n)}});
test('draws that would favor low numbers are thrown away',()=>{for(const n of[3,6,37,1000]){const lim=2**32-2**32%n,f=[lim,2**32-1,n+2];E.setSource(()=>f.shift());assert.equal(E.rnd(n),2);assert.equal(f.length,0)}E.setSource(real())});
test('two dice give all 36 pairs equally, and one throw says nothing about the next',()=>{const c=Array(36).fill(0),s=Array(36).fill(0);let last=0;for(let i=0;i<6e5;i++){const a=E.die(),b=E.die();c[a*6+b-7]++;s[last*6+a-1]++;last=b-1}fair(c,6e5/36,'pairs');fair(s,6e5/36,'streaks')});
test('the wheel has no favorite number',()=>{const c=Array(37).fill(0);for(let i=0;i<5e5;i++)c[E.wheelSpin()]++;fair(c,5e5/37,'wheel')});
test('any card can end up anywhere in the deck',()=>{const c=Array(2704).fill(0),N=1e5;for(let i=0;i<N;i++)E.deck().forEach((x,k)=>c[k*52+x]++);fair(c,N/52,'shuffle')});
test('decks are complete',()=>{assert.deepEqual(E.deck().sort((a,b)=>a-b),[...Array(52).keys()]);const n=Array(52).fill(0);E.deck(6).forEach(c=>n[c]++);assert.ok(n.every(x=>x===6))});
test('rounding is never off by more than 50 cents, and halves go to the player',()=>{for(let b=1;b<=2000;b++)for(const m of[1.5,1.2,7/6,7/5,9/5])assert.ok(Math.abs(E.money(b*m)-b*m)<=.5+1e-9);assert.equal(E.money(7.5),8);assert.equal(E.money(1.5),2);assert.equal(E.money(5.8333),6);assert.equal(E.money(1.4),1)});

// ---------- Slots ----------
const refLine=row=>{let best=null;for(const s of Object.keys(E.SPAY))for(const n of[5,4,3]){const r=row.slice(0,n);if(r.every(x=>x===s||x==='wild')&&r.includes(s)){if(!best||E.SPAY[s][n-3]>best)best=E.SPAY[s][n-3];break}}return best||0};
test('slots: every possible line pays what the table says, and the exact return is 95 to 98%',()=>{
  const reel=c=>{const w=E.SWT[c>0&&c<4?1:0],t=w.reduce((a,b)=>a+b),q=E.STAR/1000/3;return E.SYM.map((s,i)=>[s,i===7?q:(1-q)*w[i]/t]).filter(x=>x[1])};
  let ev=0,total=0;const go=(c,row,p)=>{if(c===5){const m=E.slotLine(row)?.m||0;assert.equal(m,refLine(row),row.join());ev+=p*m;total+=p;return}for(const[s,q]of reel(c))go(c+1,[...row,s],p*q)};go(0,[],1);near(total,1,1e-9);
  const base=ev*E.LINES.length,q=E.STAR/1000,p=10*q**3*(1-q)**2+5*q**4*(1-q)+q**5,spins=E.FREE*p/(1-E.FREE*p),rtp=base*(1+2*spins);
  console.log(`  slots: base ${(base*100).toFixed(2)}%, bonus 1 in ${(1/p).toFixed(0)}, return ${(rtp*100).toFixed(2)}%`);assert.ok(rtp>.95&&rtp<.98,'return '+rtp);
  let sum=0,sq=0,st=0;const N=1.5e6;for(let i=0;i<N;i++){const r=E.slotEval(E.slotSpin());sum+=r.mult;sq+=r.mult**2;if(r.free)st++}near(sum/N,base,5*Math.sqrt(sq/N/N),'simulated base');near(st/N,p,5*Math.sqrt(p/N),'simulated bonus')});
test('slots: ten different lines, whole-dollar pays, at most one star a reel on any row alike',()=>{assert.equal(new Set(E.LINES.map(String)).size,10);for(const l of E.LINES)assert.ok(l.length===5&&l.every(y=>y>=0&&y<3));for(const v of Object.values(E.SPAY).flat())assert.ok(Math.abs(v*5-Math.round(v*5))<1e-9);
  const row=[0,0,0];for(let i=0;i<2e5;i++)for(const r of E.slotSpin()){const n=r.filter(s=>s==='star').length;assert.ok(n<2);if(n)row[r.indexOf('star')]++}fair(row,(row[0]+row[1]+row[2])/3,'star rows')});
test('slots: wilds only on the middle reels, bonus at exactly 3 stars, free spins double',()=>{for(let i=0;i<5e4;i++){const g=E.slotSpin();assert.ok(!g[0].includes('wild')&&!g[4].includes('wild'))}
  const g=n=>[0,1,2,3,4].map(c=>[c<n?'star':'plum','bell','seven'].map((s,k)=>k&&c%2?'lemon':s));assert.equal(E.slotEval(g(2)).free,0);assert.equal(E.slotEval(g(3)).free,E.FREE);assert.equal(E.slotPay(10,{mult:1.2},false),12);assert.equal(E.slotPay(10,{mult:1.2},true),24)});

// ---------- Blackjack ----------
const total=cs=>{let t=0,a=0;for(const c of cs){const r=c>>2;if(r===12){a++;t+=1}else t+=Math.min(10,r+2)}return a&&t<=11?t+10:t}; // written separately from the engine
const bj=(cards,bet=10)=>{const b=new E.Blackjack();b.shoe=[...Array(100).fill(0),...C(cards).reverse()];b.start(bet);while(b.dealNext());return b};
const end=b=>{while(b.phase==='dealer'&&b.dealerNext());return b};
test('blackjack: card totals, aces included',()=>{for(const[s,t]of[['As Kd',21],['As As',12],['As As 9d',21],['As 5h Kd',16],['Ks Qd 2h',22],['As As As As 7d',21],['9s 9d 3h',21]]){assert.equal(E.bjTotal(C(s)).t,t,s)}for(let i=0;i<2e5;i++){const h=Array.from({length:2+E.rnd(6)},()=>E.rnd(52));assert.equal(E.bjTotal(h).t,total(h))}});
test('blackjack: naturals pay 3 to 2, push a dealer natural, and beat a drawn 21',()=>{let b=end(bj('As 9d Kh 9c'));assert.equal(b.ret,25);assert.equal(end(bj('As 9d Kh 9c',5)).ret,13);b=end(bj('As Kd Kh Ac'));assert.equal(b.ret,10);b=end(bj('As 7d Kh 7c 7s'));assert.equal(b.ret,25);assert.equal(b.D.length,2,'dealer does not draw against a natural')});
test('blackjack: dealer natural beats 21 and is checked before the player can add money',()=>{const b=bj('9s Kd 9h Ac');assert.equal(b.phase,'dealer');assert.equal(end(b).ret,0)});
test('blackjack: insurance costs half and pays 2 to 1',()=>{let b=bj('9s Ad 9h Kc');assert.equal(b.phase,'ins');assert.ok(!b.can('hit'));assert.equal(b.cost('ins'),5);b.act('ins');end(b);assert.equal(b.stake,15);assert.equal(b.ret,15);b=bj('9s Ad 9h 8c');b.act('ins');assert.equal(b.phase,'play');b.act('stand');end(b);assert.equal(b.ret,0);assert.equal(b.stake,15);b=bj('9s Ad 9h Kc',1);assert.ok(!b.can('ins'))});
test('blackjack: dealer draws to 16, stands on 17, soft 17 included',()=>{let b=bj('Ks 6d 8h Ac');b.act('stand');end(b);assert.equal(b.D.length,2);assert.equal(b.ret,20);b=bj('Ks 6d 8h Kc 5d');b.act('stand');end(b);assert.equal(b.D.length,3);assert.equal(b.ret,0);b=bj('Ks 6d 8h Kc 6s');b.act('stand');end(b);assert.equal(b.ret,20)});
test('blackjack: double takes one card at twice the bet',()=>{const b=bj('6s 6d 5h Kc Kh Ks');b.act('dbl');assert.equal(b.phase,'dealer');end(b);assert.equal(b.stake,20);assert.equal(b.ret,40)});
test('blackjack: splits',()=>{let b=bj('8s 6d 8h Kc 3d 2s Kh Ks 5d');b.act('split');assert.equal(b.H.length,2);assert.equal(b.H[0].bet+b.H[1].bet,20);assert.ok(b.can('dbl'),'double after split');
  b=bj('As 6d Ah Kc Kd Kh Ks');b.act('split');assert.equal(b.phase,'dealer','split aces get one card each');end(b);assert.equal(b.ret,40,'21 after a split pays even money, not 3 to 2');
  b=bj('8s 6d 8h Kc 8d 8c 8s 8h 8d 8c');b.act('split');b.act('split');b.act('split');assert.equal(b.H.length,4);assert.ok(!b.can('split'),'four hands at most')});
test('blackjack: bust loses even if the dealer busts too, and the dealer does not draw',()=>{const b=bj('Ks 6d 6h Kc Kd');b.act('hit');end(b);assert.equal(b.ret,0);assert.equal(b.D.length,2)});
test('blackjack: 150,000 random rounds settle as a second set of rules says',()=>{const b=new E.Blackjack();let seen=null,used;for(let i=0;i<1.5e5;i++){const bet=1+E.rnd(50),before=b.shoe;b.start(bet);if(b.shoe!==before){used=Array(52).fill(0)}const shoe=b.shoe;while(b.dealNext());let paid=bet;
  while(b.phase==='ins'||b.phase==='play'){const o=['hit','stand','dbl','split','ins','noins'].filter(k=>b.can(k)),k=o[E.rnd(o.length)];paid+=b.cost(k);b.act(k)}end(b);assert.equal(b.shoe,shoe,'shuffled in the middle of a round');
  const d=total(b.D),dn=b.D.length===2&&d===21;let want=b.ins&&dn?3*b.ins:0;for(const h of b.H){const t=total(h.c),n=b.H.length===1&&h.c.length===2&&t===21;if(t>21)continue;if(n)want+=dn?h.bet:h.bet+Math.floor(h.bet*1.5+.5);else if(dn)continue;else if(d>21||t>d)want+=2*h.bet;else if(t===d)want+=h.bet}
  assert.equal(b.ret,want);assert.equal(b.stake,paid);const alive=b.H.some(h=>total(h.c)<=21&&!(b.H.length===1&&h.c.length===2&&total(h.c)===21));if(alive)assert.ok(d>=17);const before17=total(b.D.slice(0,-1));if(b.D.length>2)assert.ok(before17<17);
  for(const c of[...b.D,...b.H.flatMap(h=>h.c)]){used[c]++;assert.ok(used[c]<=6,'a seventh copy of a card')}}});
test('blackjack: textbook play loses about half a percent, as in a real casino',()=>{const b=new E.Blackjack();let bet=0,net=0,sq=0;const N=2e6;
  const move=(h,u)=>{const{t,soft}=E.bjTotal(h.c),p=E.bjv(h.c[0]);if(b.can('split')){if(p===11||p===8)return'split';if(p===9&&u!==7&&u<10)return'split';if(p===7&&u<8||p===6&&u<7||(p===2||p===3)&&u<8||p===4&&(u===5||u===6))return'split'}
    if(soft){if(b.can('dbl')&&(t===18&&u>2&&u<7||t===17&&u>2&&u<7||(t===15||t===16)&&u>3&&u<7||(t===13||t===14)&&u>4&&u<7))return'dbl';return t>18||t===18&&u<9?'stand':'hit'}
    if(b.can('dbl')&&(t===11&&u<11||t===10&&u<10||t===9&&u>2&&u<7))return'dbl';if(t>16)return'stand';if(t>12)return u<7?'stand':'hit';return t===12&&u>3&&u<7?'stand':'hit'};
  for(let i=0;i<N;i++){b.start(10);while(b.dealNext());if(b.phase==='ins')b.act('noins');while(b.phase==='play')b.act(move(b.H[b.a],E.bjv(b.D[0])));end(b);const r=(b.ret-b.stake)/10;net+=r;sq+=r*r}
  const edge=-net/N*100;console.log(`  blackjack: house edge ${edge.toFixed(2)}% with textbook play`);near(edge,.43,.42,'edge')});

// ---------- Poker ----------
const ref5=cs=>{const r=cs.map(c=>c>>2).sort((a,b)=>b-a),n={};r.forEach(x=>n[x]=(n[x]||0)+1);const g=Object.entries(n).map(([a,b])=>[b,+a]).sort((a,b)=>b[0]-a[0]||b[1]-a[1]),sh=g.map(x=>x[0]).join(''),fl=new Set(cs.map(c=>c&3)).size===1;let st=sh==='11111'&&r[0]-r[4]===4?r[0]:r.join()==='12,3,2,1,0'?3:-1;
  const cat=fl&&st>=0?8:sh==='41'?7:sh==='32'?6:fl?5:st>=0?4:sh==='311'?3:sh==='221'?2:sh==='2111'?1:0;return[cat,...(cat===8||cat===4?[st]:g.map(x=>x[1]))]};
const cmp=(a,b)=>{for(let i=0;i<Math.max(a.length,b.length);i++)if((a[i]??0)!==(b[i]??0))return Math.sign((a[i]??0)-(b[i]??0));return 0};
const best7=cs=>{let b=null;for(let i=0;i<7;i++)for(let j=i+1;j<7;j++){const v=ref5(cs.filter((_,k)=>k!==i&&k!==j));if(!b||cmp(v,b)>0)b=v}return b};
test('poker: all 2,598,960 five-card hands rank correctly',()=>{const n=Array(9).fill(0);for(let a=0;a<48;a++)for(let b=a+1;b<49;b++)for(let c=b+1;c<50;c++)for(let d=c+1;d<51;d++)for(let e=d+1;e<52;e++)n[E.hcat(E.hv([a,b,c,d,e]))]++;assert.deepEqual(n,[1302540,1098240,123552,54912,10200,5108,3744,624,40])});
test('poker: 40,000 seven-card showdowns agree with a second hand reader, ties included',()=>{let ties=0;for(let i=0;i<4e4;i++){const d=E.deck(),bd=d.slice(0,5),a=[...bd,d[5],d[6]],b=[...bd,d[7],d[8]],w=cmp(best7(a),best7(b));assert.equal(Math.sign(E.hv(a)-E.hv(b)),w,a+' / '+b);if(!w)ties++}assert.ok(ties>500)});
test('poker: tricky showdowns',()=>{const v=s=>E.hv(C(s));assert.ok(v('6s 2d 3h 4c 5s Kd Kh')>v('As 2d 3h 4c 5s Kd Kh'),'ace plays low');assert.equal(v('As Kd Qh Jc 9s 3d 2h'),v('As Kd Qh Jc 9s 4d 2h'),'the sixth card never counts');assert.equal(v('2s 3d As Ks Qd Jd 10h'),v('4s 5d As Ks Qd Jd 10h'),'board plays for both');assert.ok(v('As Ad Ks Kd Qs Qd 2h')>v('As Ad Ks Kd Js 2d 3h'),'three pairs keep the best kicker')});
const seat=(n,stack,o={})=>({n,stack,sty:{agg:.5,bluff:.08,tight:.01},take(x){this.stack-=x},...o});
const table=(stacks,fn)=>{const ps=stacks.map((s,i)=>seat('p'+i,s)),io={async show(){},async ask(st){return fn(0,st,P)},async think(p,f){return fn(ps.indexOf(p),null,P,f)}};const P=new E.Poker(ps,io);return P};
test('poker: 6,000 wild hands: no money appears or vanishes, turns and raises stay legal, side pots are right',async()=>{let P;const io={async show(e){if(e==='move')assert.ok(P.p.every(p=>p.stack>=0))},ask:st=>act(P.p[0],st),think:p=>act(p,P._st)};
  async function act(p,st){return {a:['fold','call','call','raise','raise'][E.rnd(5)],to:E.rnd(400)-20}}
  const ps=[0,1,2,3].map(i=>seat('p'+i,0));P=new E.Poker(ps,io);let split=0,side=0;const pot0=P.pay;P.pay=function(sd){pot0.call(this,sd);assert.ok(this.pots.every(x=>x.el.length),'a pot with no owner')};
  for(let h=0;h<6000;h++){ps.forEach(p=>p.stack=2+E.rnd(E.rnd(2)?30:300));const start=ps.map(p=>p.stack),sum=start.reduce((a,b)=>a+b);const sd=await P.hand(1,2);
    const all=[...P.board,...ps.flatMap(p=>p.cards)];assert.equal(new Set(all).size,all.length,'same card twice');if(sd)assert.equal(P.board.length,5);
    ps.forEach((p,i)=>{assert.equal(p.stack,start[i]-p.put);assert.ok(p.put<=start[i])});assert.equal(ps.reduce((a,p)=>a+p.won,0),P.pot);assert.equal(ps.reduce((a,p)=>a+p.stack+p.won,0),sum);
    // second opinion: share out the pot one dollar level at a time
    const want=[0,0,0,0];for(let d=1;d<=Math.max(...ps.map(p=>p.put));d++){const inn=ps.filter(p=>p.put>=d);let el=inn.filter(p=>!p.fold);const b=sd?Math.max(...el.map(p=>E.hv(p.cards.concat(P.board)))):0,w=sd?el.filter(p=>E.hv(p.cards.concat(P.board))===b):el;w.forEach(p=>want[ps.indexOf(p)]+=inn.length/w.length)}
    ps.forEach((p,i)=>near(p.won,want[i],P.pots.length,'share'));if(P.pots.length>1)side++;if(P.winners.length>1)split++}
  assert.ok(side>300&&split>100,`${side} ${split}`)});
test('poker: odd dollars go to the first winner after the dealer',()=>{const P=table([0,0,0,0]);for(const btn of[0,1,2,3]){P.btn=btn;P.p.forEach((p,i)=>Object.assign(p,{put:i===3?1:2,fold:i===3,won:0,back:0,v:i<3?5:0}));P.pay(true);const first=[1,2,3,0].map(k=>(btn+k)%4).find(i=>i!==3);assert.equal(P.p[first].won,3);assert.equal(P.p.reduce((a,p)=>a+p.won,0),7)}});
test('poker: a bet nobody matches comes back',()=>{const P=table([0,0,0,0]);P.p.forEach((p,i)=>Object.assign(p,{put:[50,20,20,0][i],fold:i===3,won:0,back:0,v:[1,9,3,0][i]}));P.pay(true);assert.deepEqual(P.p.map(p=>p.won),[30,60,0,0]);assert.equal(P.winners.length,1)});
test('poker: a short stack can only win what it matched',()=>{const P=table([0,0,0,0]);P.p.forEach((p,i)=>Object.assign(p,{put:[10,50,50,5][i],fold:i===3,won:0,back:0,v:[9,5,3,0][i]}));P.pay(true);assert.deepEqual(P.p.map(p=>p.won),[35,80,0,0])});
const script=async(stacks,moves,btn=3)=>{const log=[],P=table(stacks,()=>0);const next=(i,st)=>{const m=moves.shift()||{a:'call'};log.push({i,st});return m};P.io.ask=async st=>next(0,st);P.io.think=async(p,f)=>{const d=P.decide;let s;P.decide=(q,st)=>{s=st;return null};f();P.decide=d;return next(P.p.indexOf(p),s)};P.btn=btn-1;await P.hand(1,2);return{P,log}};
test('poker: blinds, turn order, and the big blind can still raise',async()=>{const{log}=await script([100,100,100,100],[]);assert.deepEqual(log.slice(0,8).map(x=>x.i),[2,3,0,1,0,1,2,3]);assert.deepEqual(log.slice(0,4).map(x=>x.st.owe),[2,2,1,0]);assert.ok(log[3].st.canRaise);assert.equal(log[0].st.min,4)});
test('poker: a raise must at least match the last raise',async()=>{const{log}=await script([200,200,200,200],[{a:'raise',to:10},{a:'raise',to:11}]);assert.equal(log[1].st.min,18);assert.equal(log[2].st.cur,18);assert.equal(log[2].st.min,26)});
test('poker: a short all-in does not reopen the raising, a full one does',async()=>{let r=await script([200,200,200,14],[{a:'raise',to:10},{a:'raise',to:14},{a:'call'},{a:'call'}]);let back=r.log.slice(4).find(x=>x.i===2);assert.equal(back.st.owe,4);assert.equal(back.st.canRaise,false);r=await script([200,200,200,18],[{a:'raise',to:10},{a:'raise',to:18}]);back=r.log.slice(4).find(x=>x.i===2);assert.equal(back.st.canRaise,true)});
test('poker: the last player in a side pot has already won it',async()=>{const{P,log}=await script([100,100,100,10],[{a:'raise',to:10},{a:'call'},{a:'call'},{a:'fold'},{a:'raise',to:20},{a:'call'},{a:'fold'}]);const left=P.live().map(p=>P.p.indexOf(p));assert.deepEqual(left,[2,3]);assert.equal(log.at(-1).i,0,'seat 2 has nobody to bet against, so is never asked');assert.deepEqual(P.pots.map(x=>x.amt),[32,40]);assert.ok(P.p[2].won>=40)});
test('poker: no raising when everybody else is all in',async()=>{const{log}=await script([10,10,200,10],[{a:'call'},{a:'raise',to:10},{a:'raise',to:10},{a:'raise',to:10}]);const last=log.at(-1);assert.equal(last.i,2);assert.equal(last.st.canRaise,false)});
test('poker: the computer players cannot see your cards',async()=>{let reads=0;for(let k=0;k<400;k++){const P=table([200,200,200,200]);P.pot=20;P.board=E.deck().slice(0,3);const d=E.deck().filter(c=>!P.board.includes(c));P.p.forEach((p,i)=>{p.fold=false;p.cards=[d[i*2],d[i*2+1]]});const st={owe:5,pot:20,cur:5,minR:5,stack:200,bet:0,bb:2,street:1,raises:1,max:200,min:10,canRaise:true};
  E.setSource(seeded(k));const a=P.decide(P.p[1],st);P.p.forEach((p,i)=>{if(i!==1){const c=[d[20+i*2],d[21+i*2]];p.cards=new Proxy(c,{get(t,x){reads++;return t[x]}})}});E.setSource(seeded(k));assert.deepEqual(P.decide(P.p[1],st),a)}E.setSource(real());assert.equal(reads,0)});
test('poker: no seat is lucky, and the button moves every hand',async()=>{const w=[0,0,0,0],N=24000,P=table([1e9,1e9,1e9,1e9],()=>({a:'call'}));let b=P.btn;for(let i=0;i<N;i++){await P.hand(1,2);assert.equal(P.btn,(b+1)%4);b=P.btn;for(const x of P.winners)w[P.p.indexOf(x)]+=1/P.winners.length}fair(w,N/4,'seats')});
test('poker: computer players hold their own against each other without cheating the odds',async()=>{const P=table([0,0,0,0],(i,st,P,f)=>f?f():P.decide(P.p[0],st));let n=0,sd=0;for(let i=0;i<500;i++){P.p.forEach(p=>p.stack=200);sd+=await P.hand(1,2);n++;assert.equal(P.p.reduce((a,p)=>a+p.stack+p.won,0),800)}assert.ok(sd/n>.2&&sd/n<.9)});

// ---------- Roulette ----------
const allInside=()=>{const s=new Set(['0']);for(let n=1;n<37;n++)for(const h of[-1,0,1])for(const v of[-1,0,1])s.add(E.rtap(n,h,v).join());return[...s].map(k=>'n:'+k)};
test('roulette: the wheel has each number once, with 18 red and 18 black',()=>{assert.deepEqual([...E.RW].sort((a,b)=>a-b),[...Array(37).keys()]);for(let i=1;i<37;i++)assert.notEqual(E.rcol(E.RW[i]),E.rcol(E.RW[i%36+1]),'colors alternate');assert.equal(E.REDS.size,18)});
test('roulette: every bet on the table has the same 2.70% edge',()=>{const bets=[...allInside(),...Object.keys(E.OUTSIDE)];assert.equal(bets.length,37+3+24+33+22+12);for(const k of bets){let t=0;for(let n=0;n<37;n++)t+=E.rpays({[k]:1},n);near(t,36,1e-9,k)}});
test('roulette: taps only make bets that touch on the table, and outside bets lose on zero',()=>{for(const k of allInside()){const c=E.rcover(k);assert.ok([1,2,4].includes(c.length)&&new Set(c).size===c.length);if(c.length>1&&c[0]){const x=c.map(n=>(n-1)%3),y=c.map(n=>Math.floor((n-1)/3));assert.ok(Math.max(...x)-Math.min(...x)<=1&&Math.max(...y)-Math.min(...y)<=1,k)}}for(const k of Object.keys(E.OUTSIDE)){assert.ok(!E.rcover(k).includes(0));assert.equal(E.rcover(k).length,/^[dc]\d$/.test(k)?12:18)}});
test('roulette: standard payouts',()=>{assert.equal(E.rpays({'n:17':1},17),36);assert.equal(E.rpays({'n:17,20':1},20),18);assert.equal(E.rpays({'n:16,17,19,20':1},19),9);assert.equal(E.rpays({d2:1},13),3);assert.equal(E.rpays({c3:1},36),3);assert.equal(E.rpays({red:1},1),2);assert.equal(E.rpays({red:5,'n:8':5},8),180)});

// ---------- Craps ----------
const BB=6000; // big enough that rounding can't hide an error
const each=f=>{for(let a=1;a<7;a++)for(let b=1;b<7;b++)f(a,b)};
function crapsEV(k,point,extra={}){let res=0,p=0;each((a,b)=>{const r=E.crapsRoll({[k]:BB,...extra},point,a,b),o=r.out.find(x=>x.k===k);
  if(o){p+=1/36;res+=((o.stake?o.ret:o.ret+BB)-BB)/BB/36}else if(!point&&r.point){p+=1/36;res+=crapsEV(k,r.point,extra)/36}});return res/p}
test('craps: every bet has the textbook house edge, worked out exactly',()=>{near(crapsEV('pass',0),-7/495,1e-9,'pass');near(crapsEV('field',0),-1/36,1e-9,'field');near(crapsEV('seven',0),-1/6,1e-9);near(crapsEV('craps',0),-1/9,1e-9);
  let d=0;each((a,b)=>{const r=E.crapsRoll({dont:BB},0,a,b),o=r.out[0];d+=(o?(o.ret-BB)/BB:crapsEV('dont',r.point))/36});near(d,-3/220,1e-9,'dont');
  for(const[k,e]of[['p4',1/15],['p5',1/25],['p6',1/66],['p8',1/66],['p9',1/25],['p10',1/15],['h4',1/9],['h6',1/11],['h8',1/11],['h10',1/9]])for(const pt of[4,5,6,8,9,10])near(crapsEV(k,pt),-e,1e-9,k+' point '+pt);
  for(const pt of[4,5,6,8,9,10])near(crapsEV('odds',pt,{pass:BB}),0,1e-9,'odds '+pt)});
test('craps: come-out, point and seven-out',()=>{const r=(b,p,x,y)=>{const o=E.crapsRoll(b,p,x,y);return[o.point,Object.fromEntries(o.out.map(z=>[z.k,z.ret]))]};const b={pass:10,dont:10};
  assert.deepEqual(r(b,0,3,4),[0,{pass:20,dont:0}]);assert.deepEqual(r(b,0,5,6),[0,{pass:20,dont:0}]);assert.deepEqual(r(b,0,1,1),[0,{pass:0,dont:20}]);assert.deepEqual(r(b,0,1,2),[0,{pass:0,dont:20}]);assert.deepEqual(r(b,0,6,6),[0,{pass:0,dont:10}]);
  for(const[x,y]of[[2,2],[2,3],[3,3],[4,4],[4,5],[5,5]])assert.deepEqual(r(b,0,x,y),[x+y,{}]);assert.deepEqual(r(b,6,5,6),[6,{}],'11 means nothing once there is a point');assert.deepEqual(r(b,6,2,4),[0,{pass:20,dont:0}]);assert.deepEqual(r({...b,odds:10,p8:6,h8:5},6,3,4),[0,{h8:0,p8:0,pass:0,odds:0,dont:20}])});
test('craps: place and hard bets rest before a point; a winning one stays up',()=>{each((a,b)=>assert.equal(E.crapsRoll({p4:5,p6:6,h8:5,h10:5},0,a,b).out.length,0));const o=E.crapsRoll({p6:6},8,2,4).out[0];assert.deepEqual([o.stake,o.ret],[0,7]);assert.equal(E.crapsRoll({h6:5},8,3,3).out[0].ret,45);assert.equal(E.crapsRoll({h6:5},8,2,4).out[0].ret,0)});
test('craps: bets go down only when the rules allow',()=>{assert.ok(E.crapsWhy('pass',6,{}));assert.ok(E.crapsWhy('dont',6,{}));assert.ok(E.crapsWhy('odds',0,{pass:5}));assert.ok(E.crapsWhy('odds',6,{}));assert.equal(E.crapsWhy('odds',6,{pass:5}),'');assert.equal(E.oddsCap({pass:5,odds:10}),15);assert.equal(E.crapsWhy('p6',0,{}),'')});

// ---------- Bầu Cua ----------
test('bầu cua: all 216 throws pay right on every picture',()=>{for(const[k]of E.BAU){let t=0;const n=[0,0,0,0];for(let i=0;i<216;i++){const d=[i%6,Math.floor(i/6)%6,Math.floor(i/36)],m=d.filter(x=>E.BAU[x][0]===k).length,r=E.bauRet({[k]:10},d);assert.equal(r,m?10+10*m:0);t+=r;n[m]++}assert.deepEqual(n,[125,75,15,1]);near(1-t/2160,17/216,1e-9,'edge 7.87%')}
  const c=Array(216).fill(0);for(let i=0;i<4e5;i++){const[a,b,d]=E.bauRoll();c[a*36+b*6+d]++}fair(c,4e5/216,'throws')});
