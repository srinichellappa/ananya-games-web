// Actual turn-room and Snakes & Ladders renderer, with two independent clocks,
// deterministic delivery, and canvas instrumentation. No live Firebase data.
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm'),assert=require('node:assert/strict');
const src=name=>fs.readFileSync(path.join(__dirname,'../js',name),'utf8');
let now=1000;
function client(host,skew){
  const elements=new Map(),sent=[],rooms={},frames=new Map(),metrics={labels:0,blits:0,puffins:{}};let rafId=0,created=0;
  function el(id){
    if(elements.has(id))return elements.get(id);
    const cnv=new Proxy({fillText(){metrics.labels++},drawImage(){metrics.blits++}},{get:(a,k)=>a[k]||(()=>{})});
    const node={dataset:{},style:{},innerHTML:'',textContent:'',width:400,height:400,events:{},firstChild:{classList:{add(){},contains(){return false}}},
      classList:{contains:k=>k==='active',add(){},toggle(){}},getContext:()=>cnv,
      querySelector:q=>el(id+' '+q),querySelectorAll:()=>[],addEventListener:(k,f)=>node.events[k]=f,removeEventListener(){}};
    elements.set(id,node);return node;
  }
  const App={esc:String,Store:{get:(k,d)=>d,set(){}},screens:{},vibrate(){},Net:{
    me:{id:host?'host':'guest',name:host?'Host':'Guest'},isHost:()=>host,inRoom:()=>false,players:()=>[{id:'host',name:'Host'},{id:'guest',name:'Guest'}],leaveRoom(){},
    room:(e,id,t,d,r)=>rooms[id]=r,send:m=>{sent.push(structuredClone(m));return true},sendTo:(id,m)=>{sent.push(structuredClone({...m,_to:id}));return true}
  }};
  class LocalDate extends Date{static now(){return now+skew;}}
  const math=Object.create(Math);math.random=()=>0.51; // roll 4, climb the ladder to 14
  const ctx={App,document:{getElementById:el,createElement:()=>el('created'+(++created))},window:{innerWidth:400,innerHeight:800,devicePixelRatio:2,addEventListener(){}},
    performance:{now:()=>now},Date:LocalDate,Math:math,setTimeout,clearTimeout,setInterval,clearInterval,
    requestAnimationFrame:f=>{frames.set(++rafId,f);return rafId},cancelAnimationFrame:id=>frames.delete(id)};
  vm.createContext(ctx);vm.runInContext(src('turnroom.js'),ctx);vm.runInContext(src('snakes.js'),ctx);
  App.tgPuffin=(c,x,y,r,color)=>metrics.puffins[color]=[x,y];
  App.screens.snakes.onShow();
  const click=(cls,value)=>el('sl-body').events.click({target:{closest:()=>({disabled:false,classList:{contains:k=>k===cls},getAttribute:()=>value})}});
  const frame=()=>{let batch=[...frames.values()];frames.clear();for(const f of batch)f(now);};
  return {App,el,sent,rooms,metrics,click,frame,frames};
}
const h=client(true,0),g=client(false,35000),players=[{id:'host',name:'Host'},{id:'guest',name:'Guest'}];
function deliver(from,to,id){while(from.sent.length)to.rooms.snakes.onMessage(from.sent.shift(),id);}
h.rooms.snakes.onStart(players);g.rooms.snakes.onStart(players);
// RTT 240 ms with a 35-second phone clock skew. Host's time is returned at midpoint.
now+=120;deliver(g,h,'guest');now+=120;deliver(h,g,'host');
h.click('tg-color',0);deliver(h,g,'host');g.click('tg-color',1);deliver(g,h,'guest');deliver(h,g,'host');
h.click('tg-begin');deliver(h,g,'host');now+=50;deliver(g,h,'guest');now+=50;deliver(h,g,'host');
assert.equal(h.App.snakes.game.state().seq,1);assert.equal(g.App.snakes.game.state().seq,1);
assert.equal(h.metrics.labels,100);assert.equal(g.metrics.labels,100);
// Host starts immediately. Guest receives the same authoritative roll 850 ms late,
// when the host is already part-way up a ladder. It should catch up in one frame.
h.App.snakes.game.act({type:'roll'});assert.equal(h.App.snakes.game.state().dice,4);
assert.equal(h.App.snakes.game.state().last.to,14);assert.equal(h.sent.length,1);assert.equal(h.sent[0].sentAt,now);
now+=850;h.frame();deliver(h,g,'host');
function near(a,b){assert(a&&b);assert(a.every((x,i)=>Math.abs(x-b[i])<1),'puffin animation should be at same position on host and guest');}
near(h.metrics.puffins['#e5484d'],g.metrics.puffins['#e5484d']);
// Neither device repaints the static squares, ladders or snakes as the tokens move.
for(let i=0;i<12;i++){now+=50;h.frame();g.frame();}
near(h.metrics.puffins['#e5484d'],g.metrics.puffins['#e5484d']);assert.equal(h.metrics.labels,100);assert.equal(g.metrics.labels,100);
assert.equal(h.App.snakes.game.state().ps[0].pos,14);assert.equal(g.App.snakes.game.state().ps[0].pos,14);assert.equal(h.frames.size,0);assert.equal(g.frames.size,0);
// Now roll on the client. The host remains authoritative; a result that takes
// even longer than the full animation should snap to the current host position.
assert.equal(g.App.snakes.game.state().turn,1);assert.equal(g.App.snakes.game.state().nextRoll.d,4);
const oldPos=g.metrics.puffins['#2f7fd8'];g.App.snakes.game.act({type:'roll'});
assert.match(g.el('sl-body .tg-play .tg-status').innerHTML,/Guest rolled 4/);assert.notDeepEqual(g.metrics.puffins['#2f7fd8'],oldPos,'puffin starts moving before any host message');
assert.equal(g.App.snakes.game.state().ps[1].pos,0,'unconfirmed preview cannot mutate authoritative state');
g.App.snakes.game.act({type:'roll'}); // repeated press must not send a second action
assert.equal(g.sent.length,1);assert.equal(g.sent[0].t,'tg-act');
const repeated=structuredClone(g.sent[0]);now+=120;deliver(g,h,'guest');assert.equal(h.App.snakes.game.state().ps[1].pos,14);
h.rooms.snakes.onMessage(repeated,'guest');assert.equal(h.App.snakes.game.state().ps[1].pos,14,'duplicate roll ignored by host');
assert(h.sent.every(m=>!m.st.nextRoll),'host-only future value is not sent to guest');
now+=1800;h.frame();deliver(h,g,'host');near(h.metrics.puffins['#2f7fd8'],g.metrics.puffins['#2f7fd8']);
assert.equal(g.App.snakes.game.state().ps[1].pos,14);assert.equal(g.frames.size,0);
assert.equal(h.metrics.labels,100);assert.equal(g.metrics.labels,100);
console.log('Snakes & Ladders: guest reveals host-selected dice and starts moving immediately, duplicate roll rejected, late confirmation matches, static board cached.');

// The next value is sent only to the active guest, not the third player.
const multi=client(true,0),p3=[...players,{id:'other',name:'Other'}];multi.App.Net.players=()=>p3;
multi.rooms.snakes.onStart(p3);multi.sent.length=0;multi.click('tg-color',0);
multi.rooms.snakes.onMessage({t:'tg-act',a:{type:'color',c:1}},'guest');multi.rooms.snakes.onMessage({t:'tg-act',a:{type:'color',c:2}},'other');
multi.click('tg-begin');multi.sent.length=0;multi.App.snakes.game.act({type:'roll'});
assert.equal(multi.sent.length,2);assert.equal(multi.sent.find(m=>m._to==='guest').st.nextRoll.d,4);assert(!multi.sent.find(m=>m._to==='other').st.nextRoll);
// Dhaya kattai and extra turns use exactly the same prepared outcome.
const rules=multi.App.snakes.game.rules;let sample=rules.init(p3.map((p,i)=>({...p,color:i})));sample.seq=3;sample.opts={dice:'kattai'};sample.nextRoll={seq:3,k:[0,0],d:12};
const predicted=rules.previewRoll(sample,0,{type:'roll'}),official=rules.act(sample,0,{type:'roll',d:3});
assert.equal(predicted.dice,12);assert.equal(predicted.turn,0);assert.deepEqual(predicted,official);assert.equal(sample.ps[0].pos,0);
console.log('Next roll is private to the active guest; kattai, extra turns and host authority preserved.');
