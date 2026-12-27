// The rules of every game. Nothing here touches the screen or the player's balance, so all of it
// can be tested on its own (see /test). Outcomes come only from the random source below.

// ---------- Randomness: the device's cryptographic generator ----------
const _buf=new Uint32Array(1024);let _at=1024;
let _src=()=>{if(_at>=1024){crypto.getRandomValues(_buf);_at=0}return _buf[_at++]};
const setSource=f=>{_src=f}; // tests only
// Uniform whole number from 0 to n-1. Draws that would favor low numbers are thrown away.
function rnd(n){const lim=4294967296-4294967296%n;let x;do x=_src();while(x>=lim);return x%n}
function shuffle(a){for(let i=a.length-1;i>0;i--){const j=rnd(i+1);[a[i],a[j]]=[a[j],a[i]]}return a}
// One rounding rule everywhere: nearest dollar, and half a dollar goes to the player
const money=x=>Math.floor(x+.5+1e-9);

// ---------- Cards: rank*4+suit. Ranks 0..12 are 2..A; suits are spade, heart, diamond, club ----------
const RN=['2','3','4','5','6','7','8','9','10','J','Q','K','A'];
const deck=(n=1)=>shuffle(Array.from({length:52*n},(_,i)=>i%52));

// ---------- Slots: pays are multiples of the total bet ----------
const SYM=['wild','seven','bell','shoe','cherry','lemon','plum','star'];
const SPAY={seven:[2,15,150],bell:[2,10,60],shoe:[1.2,6,30],cherry:[.8,3,15],lemon:[.6,2,8],plum:[.6,1.6,6]};
const LINES=[[1,1,1,1,1],[0,0,0,0,0],[2,2,2,2,2],[0,1,2,1,0],[2,1,0,1,2],[0,0,1,2,2],[2,2,1,0,0],[1,0,0,0,1],[1,2,2,2,1],[1,0,1,2,1]];
const FREE=8,STAR=116; // a star lands on a reel 116 times in 1000, on any of its three rows alike
const SWT=[[0,5,7,9,12,14,16],[3,5,7,9,12,14,16]]; // chances out of the sum: outer reels, then the middle three (which have wilds)
const pick=w=>{let x=rnd(w.reduce((a,b)=>a+b)),i=0;while((x-=w[i])>=0)i++;return i};
const slotSpin=()=>[0,1,2,3,4].map(c=>{const r=[0,1,2].map(()=>SYM[pick(SWT[c>0&&c<4?1:0])]);if(rnd(1000)<STAR)r[rnd(3)]='star';return r});
function slotLine(row){let s=null,n=0;for(const v of row){if(v==='star')break;if(v!=='wild'){s??=v;if(v!==s)break}n++}return s&&n>=3?{s,n,m:SPAY[s][n-3]}:null}
function slotEval(g){const wins=[];LINES.forEach((l,line)=>{const w=slotLine(l.map((y,c)=>g[c][y]));if(w)wins.push({line,...w})});
  const stars=g.flat().filter(s=>s==='star').length;return {wins,mult:wins.reduce((a,w)=>a+w.m,0),stars,free:stars>=3?FREE:0}}
const slotPay=(bet,r,free)=>money(bet*r.mult)*(free?2:1);

// ---------- Blackjack: 6 decks, dealer stands on every 17, blackjack pays 3 to 2 ----------
const bjv=c=>{const r=c>>2;return r===12?11:Math.min(10,r+2)};
function bjTotal(cs){let t=0,a=0;for(const c of cs){const v=bjv(c);t+=v;if(v===11)a++}while(t>21&&a){t-=10;a--}return {t,soft:a>0}}
const isBJ=cs=>cs.length===2&&bjTotal(cs).t===21;
class Blackjack{
  constructor(){this.shoe=[];this.phase='bet';this.D=[];this.H=[];this.a=-1}
  start(bet){if(this.shoe.length<78)this.shoe=deck(6); // only ever shuffled between rounds
    this.bet=bet;this.ins=0;this.D=[];this.H=[{c:[],bet}];this.a=0;this.hole=true;this.phase='deal'}
  dealNext(){const n=this.H[0].c.length+this.D.length;(n%2?this.D:this.H[0].c).push(this.shoe.pop());if(n===3){if(bjv(this.D[0])===11)this.phase='ins';else this.peek()}return n<3}
  peek(){this.phase='play';if(isBJ(this.D)||isBJ(this.H[0].c)){this.H[0].done=true;this.a=-1;this.phase='dealer'}}
  get insCost(){return Math.floor(this.bet/2)}
  can(k){const h=this.H[this.a];if(this.phase==='ins')return k==='noins'||k==='ins'&&this.insCost>0;if(this.phase!=='play')return false;
    const two=h.c.length===2;return k==='hit'||k==='stand'||k==='dbl'&&two||k==='split'&&two&&bjv(h.c[0])===bjv(h.c[1])&&this.H.length<4}
  cost(k){return k==='ins'?this.insCost:k==='dbl'||k==='split'?this.H[this.a].bet:0}
  act(k){if(!this.can(k))throw Error('not allowed: '+k);if(k==='ins'||k==='noins'){if(k==='ins')this.ins=this.insCost;return this.peek()}
    const h=this.H[this.a];
    if(k==='stand')h.done=true;
    if(k==='hit'){h.c.push(this.shoe.pop());if(bjTotal(h.c).t>=21)h.done=true}
    if(k==='dbl'){h.bet*=2;h.c.push(this.shoe.pop());h.done=true}
    if(k==='split'){const ace=bjv(h.c[0])===11,n={c:[h.c.pop(),this.shoe.pop()],bet:h.bet,split:true};h.split=true;h.c.push(this.shoe.pop());this.H.splice(this.a+1,0,n);for(const x of[h,n])if(ace||bjTotal(x.c).t===21)x.done=true}
    this.a=this.H.findIndex(x=>!x.done);if(this.a<0)this.phase='dealer'}
  natural(h){return isBJ(h.c)&&!h.split}
  dealerNext(){this.hole=false;if(this.H.some(h=>bjTotal(h.c).t<=21&&!this.natural(h))&&bjTotal(this.D).t<17){this.D.push(this.shoe.pop());return true}this.settle();return false}
  settle(){const d=bjTotal(this.D).t,dbj=isBJ(this.D);this.stake=this.ins;this.ret=this.ins&&dbj?this.ins*3:0;
    for(const h of this.H){const t=bjTotal(h.c).t,n=this.natural(h);let r=0;
      if(t>21)h.res='Bust';else if(n&&!dbj){r=h.bet+money(h.bet*1.5);h.res='Blackjack'}else if(dbj&&!n)h.res='Lose';else if(d>21||t>d){r=h.bet*2;h.res='Win'}else if(t===d){r=h.bet;h.res='Push'}else h.res='Lose';
      this.stake+=h.bet;this.ret+=r}
    this.phase='done'}
}

// ---------- Poker hand value for 5 to 7 cards; higher wins, equal ties ----------
const HN=['High card','A pair','Two pair','Three of a kind','A straight','A flush','A full house','Four of a kind','A straight flush'];
function strTop(m){for(let h=12;h>=4;h--)if(((m>>(h-4))&31)===31)return h;return (m&4111)===4111?3:-1}
function hv(cs){const rc=new Uint8Array(13),sc=[0,0,0,0],sm=[0,0,0,0];let m=0;
  for(const c of cs){const r=c>>2,s=c&3;rc[r]++;sc[s]++;sm[s]|=1<<r;m|=1<<r}
  const pack=(cat,ks)=>{let v=cat;for(let i=0;i<5;i++)v=v*16+(ks[i]??0);return v};
  const top=(mask,n,ex=[])=>{const o=[];for(let r=12;r>=0&&o.length<n;r--)if(mask>>r&1&&!ex.includes(r))o.push(r);return o};
  const f=sc.findIndex(x=>x>=5);
  if(f>=0){const s=strTop(sm[f]);if(s>=0)return pack(8,[s])}
  const q=[],t=[],p=[];for(let r=12;r>=0;r--){if(rc[r]===4)q.push(r);else if(rc[r]===3)t.push(r);else if(rc[r]===2)p.push(r)}
  if(q.length)return pack(7,[q[0],...top(m,1,[q[0]])]);
  if(t.length&&(t.length>1||p.length))return pack(6,[t[0],Math.max(t[1]??-1,p[0]??-1)]);
  if(f>=0)return pack(5,top(sm[f],5));
  const s=strTop(m);if(s>=0)return pack(4,[s]);
  if(t.length)return pack(3,[t[0],...top(m,2,[t[0]])]);
  if(p.length>1)return pack(2,[p[0],p[1],...top(m,1,[p[0],p[1]])]);
  if(p.length)return pack(1,[p[0],...top(m,3,[p[0]])]);
  return pack(0,top(m,5))}
const hcat=v=>Math.floor(v/1048576),hname=v=>HN[hcat(v)];
// How often these cards win, judged only from what this player can see
function equity(hole,board,opp,n=160){let w=0;const known=new Set([...hole,...board]),rest=[];for(let i=0;i<52;i++)if(!known.has(i))rest.push(i);
  const need=opp*2+5-board.length;
  for(let k=0;k<n;k++){for(let i=0;i<need;i++){const j=i+rnd(rest.length-i);[rest[i],rest[j]]=[rest[j],rest[i]]}
    const b=board.concat(rest.slice(opp*2,need)),me=hv(hole.concat(b));let best=true,tie=1;
    for(let o=0;o<opp;o++){const v=hv([rest[o*2],rest[o*2+1],...b]);if(v>me){best=false;break}if(v===me)tie++}
    if(best)w+=1/tie}
  return w/n}
function botMove(st,sty){const {eq,opp,owe,pot,cur,minR,stack,bet,bb,street,raises}=st,R=()=>rnd(1000)/1000,fair=1/(opp+1),u=bb>2?5:1;
  const to=f=>Math.min(cur+Math.max(minR,Math.round((pot+owe)*f/u)*u),bet+stack);
  if(!owe){if(eq>fair*1.5&&R()<sty.agg+.25||R()<sty.bluff)return {a:'raise',to:to(.45+R()*.4)};return {a:'call'}}
  const need=owe/(pot+owe),e=eq-(street?.09:.04)*Math.min(1.2,owe/Math.max(1,pot-owe)),big=owe>stack*.4;
  if(e>Math.max(.5,fair*1.75)&&raises<3&&R()<sty.agg)return {a:'raise',to:to(.6+R()*.5)};
  if(raises<2&&R()<sty.bluff*.5&&!big)return {a:'raise',to:to(.7)};
  if(e>need+sty.tight+(big?.07:0))return {a:'call'};
  if(!street&&owe<=bb&&eq>fair*(.78+sty.tight*2))return {a:'call'};
  return {a:'fold'}}
class Poker{ // no-limit Texas Hold'em. players[0] is the person; io.ask / io.think / io.show are awaited
  constructor(players,io){this.p=players;this.io=io;this.btn=rnd(players.length)}
  put(i,n){const p=this.p[i];n=Math.min(n,p.stack);p.take(n);p.bet+=n;p.put+=n;this.pot+=n;if(p.stack<=0)p.allin=true;return n}
  live(){return this.p.filter(p=>!p.fold)}
  async hand(sb,bb){const N=this.p.length;this.bb=bb;this.pot=0;this.board=[];this.over=false;this.turn=-1;this.d=deck();this.btn=(this.btn+1)%N;
    for(const p of this.p)Object.assign(p,{bet:0,put:0,fold:false,allin:false,cards:[],say:'',show:false,won:0,back:0,v:0});
    for(let k=0;k<2*N;k++)this.p[(this.btn+1+k)%N].cards.push(this.d.pop()); // one at a time from the dealer's left
    this.put((this.btn+1)%N,sb);this.put((this.btn+2)%N,bb);this.cur=bb;this.minR=bb;await this.io.show('deal');
    for(let st=0;st<4;st++){this.street=st;
      if(st){for(const p of this.p){p.bet=0;if(!p.fold&&!p.allin)p.say=''}this.cur=0;this.minR=bb;for(let k=st===1?3:1;k--;)this.board.push(this.d.pop());await this.io.show('board')}
      await this.round((this.btn+(st?1:3))%N);if(this.live().length<2)break}
    const sd=this.live().length>1;if(sd)for(const p of this.live()){p.show=true;p.v=hv(p.cards.concat(this.board))}
    this.pay(sd);this.over=true;await this.io.show('end');return sd}
  async round(start){const N=this.p.length;this.raises=0;const acted=new Set(),canAct=()=>this.p.filter(p=>!p.fold&&!p.allin);
    let todo=new Set(canAct());if(todo.size<2&&![...todo].some(p=>p.bet<this.cur))return;
    for(let i=start;todo.size;i=(i+1)%N){const p=this.p[i];if(!todo.has(p))continue;if(this.live().length<2)return;
      todo.delete(p);if(p.stack<=0){p.allin=true;continue}
      const stack=p.stack,owe=Math.min(this.cur-p.bet,stack),max=p.bet+stack;
      if(!owe&&!canAct().some(x=>x!==p))continue; // nobody left to bet against: what's in the side pot is already theirs
      this.turn=i;
      // An all-in for less than a full raise doesn't let players who already acted raise again,
      // and there is nothing to raise when everybody else is all in
      const canRaise=max>this.cur&&(!acted.has(p)||this.cur-p.bet>=this.minR)&&canAct().some(x=>x!==p);
      const st={owe,pot:this.pot,cur:this.cur,minR:this.minR,stack,bet:p.bet,bb:this.bb,street:this.street,raises:this.raises,max,min:Math.min(this.cur+this.minR,max),canRaise};
      await this.io.show('turn');
      const mv=i?await this.io.think(p,()=>this.decide(p,st)):await this.io.ask(st);
      if(mv.a==='fold'){p.fold=true;p.say='Fold'}
      else if(mv.a==='raise'&&canRaise){const to=Math.max(st.min,Math.min(mv.to,max)),was=this.cur;this.put(i,to-p.bet);
        this.minR=Math.max(this.minR,p.bet-was);this.cur=p.bet;this.raises++;todo=new Set(canAct().filter(x=>x!==p));p.say=p.allin?'All in':was?'Raise':'Bet'}
      else{const n=this.put(i,owe);p.say=p.allin?'All in':n?'Call':'Check'}
      acted.add(p);this.turn=-1;await this.io.show('move')}}
  decide(p,st){const s={...st,opp:this.live().length-1};s.eq=equity(p.cards,this.board,s.opp);return botMove(s,p.sty)} // sees its own cards and the board, nothing else
  pay(sd){const N=this.p.length,left=this.p.map(p=>p.put);this.winners=[];this.pots=[];
    for(;;){const inn=left.map((x,i)=>i).filter(i=>left[i]>0);if(!inn.length)break;const m=Math.min(...inn.map(i=>left[i]));for(const i of inn)left[i]-=m;
      if(inn.length===1){this.p[inn[0]].back+=m;this.p[inn[0]].won+=m;continue} // nobody matched it, so it goes back
      const amt=m*inn.length,el=inn.filter(i=>!this.p[i].fold),key=el.join(),last=this.pots.at(-1);if(last&&last.key===key||!el.length)last.amt+=amt;else this.pots.push({key,el,amt})}
    for(const pot of this.pots){const best=sd?Math.max(...pot.el.map(i=>this.p[i].v)):0;
      const w=pot.el.filter(i=>!sd||this.p[i].v===best).sort((a,b)=>(a-this.btn-1+N)%N-(b-this.btn-1+N)%N),sh=Math.floor(pot.amt/w.length); // odd chips go to the dealer's left
      w.forEach((i,k)=>{this.p[i].won+=sh+(k<pot.amt-sh*w.length?1:0);if(!this.winners.includes(this.p[i]))this.winners.push(this.p[i])})}}
}

// ---------- Roulette, single zero ----------
const RW=[0,32,15,19,4,21,2,25,17,34,6,27,13,36,11,30,8,23,10,5,24,16,33,1,20,14,31,9,22,18,29,7,28,12,35,3,26];
const REDS=new Set([1,3,5,7,9,12,14,16,18,19,21,23,25,27,30,32,34,36]);
const rcol=n=>n?REDS.has(n)?'R':'B':'G',wheelSpin=()=>rnd(37);
const OUTSIDE={red:n=>REDS.has(n),black:n=>!REDS.has(n),even:n=>n%2===0,odd:n=>n%2===1,low:n=>n<19,high:n=>n>18,d1:n=>n<13,d2:n=>n>12&&n<25,d3:n=>n>24,c1:n=>n%3===1,c2:n=>n%3===2,c3:n=>n%3===0};
const rcover=k=>k.startsWith('n:')?k.slice(2).split(',').map(Number):Array.from({length:36},(_,i)=>i+1).filter(OUTSIDE[k]);
const rpays=(bets,n)=>Object.entries(bets).reduce((t,[k,v])=>{const c=rcover(k);return t+(c.includes(n)?v*36/c.length:0)},0);
// Which numbers a tap covers: h is -1/0/1 for the left/right line, v is -1/0/1 for the line above/below
function rtap(n,h,v){const c=(n-1)%3,w=Math.floor((n-1)/3);if(c+h<0||c+h>2)h=0;if(v>0&&w===11)v=0;if(v<0&&w===0)return [0,n];
  const s=[n];if(h)s.push(n+h);if(v)s.push(...s.map(q=>q+v*3));return s.sort((a,b)=>a-b)}

// ---------- Craps ----------
const die=()=>1+rnd(6);
const PLACE={4:9/5,5:7/5,6:7/6,8:7/6,9:7/5,10:9/5},ODDS={4:2,5:3/2,6:6/5,8:6/5,9:3/2,10:2},HARD={4:7,6:9,8:9,10:7},FIELD={2:2,3:1,4:1,9:1,10:1,11:1,12:3};
// Takes the bets, the point (0 before there is one) and two dice; returns what each bet does and the next point
function crapsRoll(b,point,d1,d2){const s=d1+d2,out=[];let next=point;
  const win=(k,m)=>b[k]&&out.push({k,stake:b[k],ret:b[k]+money(b[k]*m),win:true}),lose=k=>b[k]&&out.push({k,stake:b[k],ret:0}),push=k=>b[k]&&out.push({k,stake:b[k],ret:b[k]}),stay=(k,m)=>b[k]&&out.push({k,stake:0,ret:money(b[k]*m),win:true});
  FIELD[s]?win('field',FIELD[s]):lose('field');
  s===7?win('seven',4):lose('seven');[2,3,12].includes(s)?win('craps',7):lose('craps');
  if(!point){if(s===7||s===11){win('pass',1);lose('dont')}else if(s===2||s===3){lose('pass');win('dont',1)}else if(s===12){lose('pass');push('dont')}else next=s}
  else{for(const n in HARD)if(s===+n)d1===d2?stay('h'+n,HARD[n]):lose('h'+n);else if(s===7)lose('h'+n);
    for(const n in PLACE)if(s===+n)stay('p'+n,PLACE[n]);else if(s===7)lose('p'+n);
    if(s===point){win('pass',1);win('odds',ODDS[point]);lose('dont');next=0}else if(s===7){lose('pass');lose('odds');win('dont',1);next=0}}
  return {s,out,point:next}}
// Why a bet can't be placed right now, or '' if it can
const crapsWhy=(k,point,b)=>k==='pass'&&point?'Pass is for a new shooter':k==='dont'&&point?'Don’t pass is for a new shooter':k==='odds'&&(!point||!b.pass)?'Odds go behind a Pass bet once there’s a point':'';
const oddsCap=b=>(b.pass||0)*5-(b.odds||0);

// ---------- Bầu Cua: even money for each die that matches ----------
const BAU=[['nai','Nai','deer'],['bau','Bầu','gourd'],['ga','Gà','rooster'],['ca','Cá','fish'],['cua','Cua','crab'],['tom','Tôm','prawn']];
const bauRoll=()=>[rnd(6),rnd(6),rnd(6)];
const bauRet=(bets,dice)=>Object.entries(bets).reduce((t,[k,v])=>{const n=dice.filter(d=>BAU[d][0]===k).length;return t+(n?v*(n+1):0)},0);

if(typeof module!=='undefined')module.exports={setSource,rnd,shuffle,money,RN,deck,SYM,SPAY,LINES,FREE,STAR,SWT,slotSpin,slotLine,slotEval,slotPay,bjv,bjTotal,isBJ,Blackjack,HN,hv,hcat,hname,equity,botMove,Poker,RW,REDS,rcol,wheelSpin,OUTSIDE,rcover,rpays,rtap,die,PLACE,ODDS,HARD,FIELD,crapsRoll,crapsWhy,oddsCap,BAU,bauRoll,bauRet};
