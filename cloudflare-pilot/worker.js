
import { DurableObject } from "cloudflare:workers";
import { assets } from "./assets.js";
  var JUMPS = { 1: 38, 4: 14, 9: 31, 21: 42, 28: 84, 36: 44, 51: 67, 71: 91, 80: 100,          // ladders
    16: 6, 47: 26, 49: 11, 56: 53, 62: 19, 64: 60, 87: 24, 93: 73, 95: 75, 98: 78 };         // snakes
  function isKattai(st) { return !!(st && st.opts && st.opts.dice === 'kattai'); }
  function kattai() { var a = Math.floor(Math.random() * 4), b = Math.floor(Math.random() * 4); return { k: [a, b], d: a + b || 12 }; }
  function again(st, d) { return isKattai(st) ? d === 12 : d === 6; }
  function nextTurn(st, from) {
    for (var k = 1; k <= st.ps.length; k++) { var i = (from + k) % st.ps.length; if (!st.ps[i].gone && st.done.indexOf(i) < 0) return i; }
    return from;
  }
  // the game is over when only one puffin is still on the way: it gets the last place
  function settle(st) {
    var left = st.ps.map(function (p, i) { return i; }).filter(function (i) { return !st.ps[i].gone && st.done.indexOf(i) < 0; });
    if (left.length > 1) return;
    st.over = true;
    if (left.length) { st.done.push(left[0]); if (st.winner < 0) st.winner = left[0]; }
  }
  function prepared(st){
    var r=st.nextRoll;if(!r||r.seq!==st.seq)return null;
    if(isKattai(st))return Array.isArray(r.k)&&r.k.length===2&&r.k.every(k=>Number.isInteger(k)&&k>=0&&k<=3)&&r.d===(r.k[0]+r.k[1]||12)?r:null;
    return Number.isInteger(r.d)&&r.d>=1&&r.d<=6?r:null;
  }
  function applyAction(st,pi,a){
      st = JSON.parse(JSON.stringify(st));
      if (a.type === 'gone') {
        st.ps.forEach(function (p) { if (p.id === a.id) p.gone = true; });
        if (!st.over) settle(st);
        if (!st.over && st.ps[st.turn].gone) st.turn = nextTurn(st, st.turn);
        return st;
      }
      if (a.type === 'end') { if (st.done.length) st.over = true; return st; }
      if (a.type !== 'roll' || pi !== st.turn || st.over) return st;
      var d, p = st.ps[pi], from = p.pos;
      var roll=prepared(st);delete st.nextRoll;
      if (isKattai(st)) { var kt=roll||kattai();d=kt.d;st.k=kt.k; } else d=roll?roll.d:1+Math.floor(Math.random()*6);
      var mid = from + d, to = mid;
      if (mid > 100) { mid = from; to = from; }
      else if (JUMPS[mid]) to = JUMPS[mid];
      p.pos = to; st.dice = d;
      st.last = { p: pi, from: from, mid: mid, to: to, d: d, kind: to > mid ? 'ladder' : to < mid ? 'snake' : (mid === from && d ? 'stay' : '') };
      if (to === 100) {
        st.done.push(pi); if (st.winner < 0) st.winner = pi;
        settle(st); if (!st.over) st.turn = nextTurn(st, pi);
      } else if (!again(st, d)) st.turn = nextTurn(st, pi);
      return st;
  }

const TTL=2*60*60*1000;
const BOT_NAMES=['Computer','Robo','Chip','Beep'];
const validToken=s=>typeof s==='string'&&/^[a-f0-9]{32}$/.test(s);
function initial(ps,opts,seq){return {ps:ps.map(p=>({id:p.id,name:p.name,bot:!!p.bot,c:p.color,pos:0,gone:false})),turn:0,dice:0,last:null,winner:-1,done:[],over:false,opts,seq};}
export class GameRoom extends DurableObject {
  constructor(ctx,env){super(ctx,env);this.sql=ctx.storage.sql;this.sql.exec("CREATE TABLE IF NOT EXISTS room (id INTEGER PRIMARY KEY, data TEXT)");}

  directory(){this.sql.exec("CREATE TABLE IF NOT EXISTS directory (id TEXT PRIMARY KEY, label TEXT, players INTEGER, expiry INTEGER)");}
  updateListing(entry){this.directory();this.sql.exec("DELETE FROM directory WHERE expiry<=?",Date.now());if(!validToken(entry.id))return;if(!entry.open){this.sql.exec("DELETE FROM directory WHERE id=?",entry.id);return;}this.sql.exec("INSERT OR REPLACE INTO directory VALUES (?,?,?,?)",entry.id,String(entry.label).slice(0,60),entry.players,Date.now()+45000);}
  listRooms(){this.directory();this.sql.exec("DELETE FROM directory WHERE expiry<=?",Date.now());return this.sql.exec("SELECT id,label,players FROM directory ORDER BY expiry DESC LIMIT 50").toArray();}
  async advertise(r){if(!r?.key||!r.scope)return;const owner=r.players.find(p=>p.id===r.host);const connected=this.ctx.getWebSockets().some(s=>s.deserializeAttachment()?.id===r.host);
    const label=(owner?.name||'Player')+"'s game";
    try{await this.env.ROOMS.getByName('directory:'+r.scope+':'+(r.game||'snakes')).updateListing({id:r.key,label,players:r.players.length,open:!!owner&&connected&&!r.st&&!r.started&&r.players.length<(r.max||4)});}catch(e){console.error('Discovery update failed',String(e));}
  }
  read(){const x=this.sql.exec("SELECT data FROM room WHERE id=1").toArray()[0];return x?JSON.parse(x.data):null;}
  async save(r){r.expires=Date.now()+TTL;this.sql.exec("INSERT OR REPLACE INTO room VALUES (1,?)",JSON.stringify(r));await this.schedule(r);}
  async schedule(r){await this.ctx.storage.setAlarm(Math.min(r.expires,r.botAt||Infinity));}
  send(ws,m){try{ws.send(JSON.stringify(m));}catch{}}
  broadcast(r){for(const ws of this.ctx.getWebSockets()){const a=ws.deserializeAttachment();if(a?.id&&r.players.some(p=>p.id===a.id)){this.send(ws,{t:'room',host:r.host,players:r.players.map(({id,name})=>({id,name})),started:!!r.st||!!r.started});if(r.st)this.send(ws,{t:'tg-st',st:r.st});}}}
  sync(ws,r){this.send(ws,{t:'room',host:r.host,players:r.players.map(({id,name})=>({id,name})),started:!!r.st||!!r.started});if(r.st)this.send(ws,{t:'tg-st',st:r.st});}
  async fetch(req){if(req.headers.get('Upgrade')?.toLowerCase()!=='websocket')return new Response('Upgrade required',{status:426});
    if(this.ctx.getWebSockets().length>=12)return new Response('Room connection limit',{status:429});
    const pair=new WebSocketPair();this.ctx.acceptWebSocket(pair[1]);pair[1].serializeAttachment({roomKey:new URL(req.url).pathname.split('/').pop()});return new Response(null,{status:101,webSocket:pair[0]});}
  fail(ws,message,r){this.send(ws,{t:'error',message});if(r?.st)this.send(ws,{t:'tg-st',st:r.st});}
  bot(r){delete r.botAt;const s=r.st;if(s&&!s.setup&&!s.over&&s.ps[s.turn].bot){const L=s.last;r.botAt=Date.now()+850+(L?170*Math.max(0,L.mid-L.from)+(L.to!==L.mid?700:0):0);}}
  async webSocketMessage(ws,raw){
    if(typeof raw!=='string'||raw.length>131072){ws.close(1009,'Invalid message');return;}
    let m;try{m=JSON.parse(raw);}catch{return;}if(!m||typeof m!=='object')return;
    if(m.t==='ping'){this.send(ws,{t:'pong',id:m.id});const r=this.read();if(r&&!r.st&&!r.started&&ws.deserializeAttachment()?.id===r.host)await this.advertise(r);return;}
    let r=this.read(),a=ws.deserializeAttachment()||{},p;
    if(r&&r.expires<Date.now()){this.sql.exec("DELETE FROM room");r=null;}
    if(m.t==='hello'){
      if(a.id||!(validToken(m.id)||/^[a-f0-9]{1,8}$/.test(m.id||''))||!validToken(m.token))return this.fail(ws,'Invalid session');
      const scope= m.scope==='public'||/^[a-f0-9]{64}$/.test(m.scope||'')?m.scope:'public';
      const game=typeof m.game==='string'&&/^[a-z0-9-]{1,30}$/.test(m.game)?m.game:'snakes';
      const name=String(m.name||'Player').trim().slice(0,20)||'Player';
      if(!r){if(!m.create)return this.fail(ws,'Game not found or expired');r={key:a.roomKey,scope,game,max:game==='snakes'?(Number(m.max)>=6?6:4):game==='duelparty'?6:Math.min(6,Math.max(2,Math.floor(Number(m.max)||2))),pair:!!m.pair,host:m.id,players:[],opts:{dice:m.dice==='kattai'?'kattai':'dice'},st:null,expires:Date.now()+TTL};}
      if((r.game||'snakes')!==game||r.scope&&r.scope!==scope)return this.fail(ws,'Game not found or expired');
      if(game==='snakes'&&r.max>4&&Number(m.max)<6)return this.fail(ws,'Please update Ananya Games to join this six-player room');
      p=r.players.find(q=>q.id===m.id);
      if(p&&p.token!==m.token)return this.fail(ws,'Invalid session');
      if(!p){if(!m.create&&!this.ctx.getWebSockets().some(s=>s.deserializeAttachment()?.id===r.host))return this.fail(ws,'Host disconnected');if(r.st||r.started||r.players.length>=(r.max||4))return this.fail(ws,'Game already started or full');p={id:m.id,name,token:m.token};r.players.push(p);}
      for(const other of this.ctx.getWebSockets()){if(other!==ws&&other.deserializeAttachment()?.id===p.id)other.close(4001,'Reconnected');}
      ws.serializeAttachment({id:p.id,roomKey:a.roomKey});if(r.pair&&r.players.length===2)r.started=true;await this.save(r);this.send(ws,{t:'chat-history',entries:r.chat||[]});this.broadcast(this.read()||r);if(!r.st)await this.advertise(this.read()||r);return;
    }
    if(!r||!a.id||(p=r.players.find(q=>q.id===a.id))==null)return this.fail(ws,'Join a game first');
    const host=a.id===r.host;
    if(m.t==='chat'){
      const body=typeof m.text==='string'?m.text.trim().slice(0,240):'';
      if(!body)return;
      const stamp=Date.now();
      if(stamp-(p.chatAt||0)<500){this.send(ws,{t:'chat-error',message:'Please wait a moment before sending again.'});return;}
      p.chatAt=stamp;
      const entry={id:(r.chatSeq||0)+1,from:p.id,name:p.name,text:body};
      r.chatSeq=entry.id;r.chat=(r.chat||[]).concat(entry).slice(-60);
      await this.save(r);
      for(const other of this.ctx.getWebSockets()){const id=other.deserializeAttachment()?.id;if(id&&r.players.some(q=>q.id===id))this.send(other,{t:'chat',entry});}
      return;
    }
    if(r.game&&r.game!=='snakes'){
      if(m.t==='leave'){await this.depart(r,a.id,ws);return;}
      if(m.t==='start'){
        if(!host||r.started||r.players.length<2)return this.fail(ws,'Wait for another player');
        r.started=true;await this.save(r);this.broadcast(r);await this.advertise(r);return;
      }
      if(m.t==='relay'&&r.started&&m.msg&&typeof m.msg==='object'&&!Array.isArray(m.msg)){
        for(const other of this.ctx.getWebSockets()){
          const to=other.deserializeAttachment()?.id;
          if(to&&to!==a.id&&r.players.some(q=>q.id===to)&&(!m.to||m.to===to))this.send(other,{t:'relay',from:a.id,msg:m.msg});
        }
        return;
      }
      return;
    }
    if(m.t==='leave'){
      if(!r.st){r.players=r.players.filter(q=>q.id!==a.id);if(host&&r.players.length)r.host=r.players[0].id;}
      else if(!r.st.over){if(r.st.setup){r.st.ps=r.st.ps.filter(q=>q.id!==a.id);r.players=r.players.filter(q=>q.id!==a.id);if(host&&r.players.length)r.host=r.players[0].id;if(!r.players.length)r.st=null;else r.st.seq++;}else{r.st=applyAction(r.st,-1,{type:'gone',id:a.id});r.st.seq++;this.bot(r);}}
      if(!this.ctx.getWebSockets().some(s=>s!==ws&&s.readyState!==3&&r.players.some(p=>p.id===s.deserializeAttachment()?.id))){delete r.chat;delete r.chatSeq;}
      await this.save(r);this.broadcast(this.read()||r);if(!r.st)await this.advertise(this.read()||r);ws.close(1000,'Left');return;
    }
    if(m.t==='start'){
      if(!host||r.st||!r.players.length)return this.fail(ws,'Only the host can start',r);
      r.st={setup:true,seq:1,ps:r.players.map(({id,name})=>({id,name,color:-1}))};await this.save(r);this.broadcast(this.read()||r);await this.advertise(this.read()||r);return;
    }
    if(m.t!=='action'||!r.st||!m.a)return;
    let s=r.st;const act=m.a,pi=s.ps.findIndex(q=>q.id===a.id);
    if(pi<0||s.ps[pi].gone)return this.fail(ws,'Player not active',r);
    if(m.seq!==s.seq&&!(s.setup&&act.type==='color'&&Number.isInteger(m.seq)&&m.seq>=1&&m.seq<s.seq))return this.fail(ws,'Board updated; retry',r);
    if(s.setup){
      if(act.type==='color'&&Number.isInteger(act.c)&&act.c>=0&&act.c<9&&!s.ps.some(q=>q.id!==a.id&&q.color===act.c)){s.ps[pi].color=act.c;}
      else if(host&&act.type==='addbot'&&s.ps.length<(r.max||4)&&s.ps.filter(q=>q.bot).length<2){let n=s.ps.filter(q=>q.bot).length;s.ps.push({id:'bot'+n,name:BOT_NAMES[n],bot:true,color:-1});}
      else if(host&&act.type==='dropbot'&&s.ps.at(-1)?.bot){s.ps.pop();}
      else if(host&&act.type==='begin'&&s.ps.length>=2&&s.ps.every(q=>q.bot||q.color>=0)){for(const q of s.ps){if(q.color<0)q.color=Array.from({length:9},(_,i)=>(s.ps[0].color+1+i)%9).find(c=>!s.ps.some(z=>z.color===c));}r.st=initial(s.ps,r.opts,s.seq);}
      else return this.fail(ws,'Select an available colour or wait for everyone',r);
    }else if(act.type==='roll'&&!s.over&&pi===s.turn){r.st=applyAction(s,pi,{type:'roll'});}
    else if(host&&act.type==='end'&&s.done.length&&!s.over){r.st=applyAction(s,pi,{type:'end'});}
    else if(host&&act.type==='again'&&s.over){const ps=s.ps.filter(q=>!q.gone).map(q=>({...q,color:q.c}));if(ps.length<2)return this.fail(ws,'Not enough players',r);r.st=initial(ps,r.opts,s.seq);}
    else return this.fail(ws,'Action not allowed',r);
    r.st.seq++;this.bot(r);await this.save(r);this.broadcast(this.read()||r);
  }
  async depart(r,id,ws){
    const gone=r.players.find(p=>p.id===id);if(!gone)return;
    if(id===r.host||r.pair){
      r.players=[];r.started=true;await this.save(r);await this.advertise(r);
      for(const other of this.ctx.getWebSockets())if(other!==ws){this.send(other,{t:'closed',reason:id===r.host?'host-left':'left'});other.close(1000,'Room closed');}
      this.sql.exec("DELETE FROM room");try{ws.close(1000,'Left');}catch{}return;
    }
    r.players=r.players.filter(p=>p.id!==id);await this.save(r);this.broadcast(r);await this.advertise(r);
    if(r.started)for(const other of this.ctx.getWebSockets())if(other!==ws&&other.deserializeAttachment()?.id)this.send(other,{t:'left',player:{id:gone.id,name:gone.name}});
    try{ws.close(1000,'Left');}catch{}
  }
  async alarm(){const r=this.read();if(!r)return;if(r.expires<=Date.now()){for(const ws of this.ctx.getWebSockets())ws.close(1000,'Room expired');this.sql.exec("DELETE FROM room");return;}if(r.botAt&&r.botAt<=Date.now()){let s=r.st;if(s&&!s.setup&&!s.over&&s.ps[s.turn].bot){r.st=applyAction(s,s.turn,{type:'roll'});r.st.seq++;}this.bot(r);await this.save(r);this.broadcast(this.read()||r);}else await this.schedule(r);}
  async webSocketClose(ws,code){try{ws.close(code===1006?1000:code,'Closed');}catch{}const r=this.read();const id=ws.deserializeAttachment()?.id;if(r?.chat&&id&&!this.ctx.getWebSockets().some(s=>s!==ws&&s.readyState!==3&&r.players.some(p=>p.id===s.deserializeAttachment()?.id))){delete r.chat;delete r.chatSeq;await this.save(r);}if(r?.game&&r.game!=='snakes'&&id&&!this.ctx.getWebSockets().some(s=>s!==ws&&s.deserializeAttachment()?.id===id)){await this.depart(r,id,ws);return;}if(r?.key&&r.scope&&!r.st&&ws.deserializeAttachment()?.id===r.host&&!this.ctx.getWebSockets().some(s=>s!==ws&&s.deserializeAttachment()?.id===r.host)){try{await this.env.ROOMS.getByName('directory:'+r.scope+':'+(r.game||'snakes')).updateListing({id:r.key,open:false});}catch{}}}
  webSocketError(ws){try{ws.close(1011,'Connection error');}catch{}}
}
const APP_ORIGINS=new Set(['https://ananyagames.eyunni.family','https://ananya-games-pilot.eyunni.workers.dev']);
function allowedOrigin(req,u){const o=req.headers.get('Origin');return o===u.origin||APP_ORIGINS.has(o)&&APP_ORIGINS.has(u.origin);}
function lobbyHeaders(req,u){const h={'Cache-Control':'no-store','X-Robots-Tag':'noindex','Vary':'Origin'};if(allowedOrigin(req,u)&&req.headers.get('Origin'))h['Access-Control-Allow-Origin']=req.headers.get('Origin');return h;}
const SOURCE='https://raw.githubusercontent.com/srinichellappa/ananya-games-web/a4910e15334174b80f42387e78f4830a1c11a495';
const MIME={js:'application/javascript',css:'text/css',html:'text/html',json:'application/json',webmanifest:'application/manifest+json',png:'image/png',svg:'image/svg+xml',jpg:'image/jpeg',jpeg:'image/jpeg',webp:'image/webp',gif:'image/gif',mp3:'audio/mpeg',ogg:'audio/ogg',wav:'audio/wav',woff2:'font/woff2',ico:'image/x-icon'};
export default {async fetch(req,env){
  const u=new URL(req.url);
  if(u.pathname==='/health')return Response.json({app:'Ananya Games',source:'a4910e15334174b80f42387e78f4830a1c11a495',transport:'WebSocket',version:'3.1.2'});
  const directory=u.pathname.match(/^\/lobby\/(public|[a-f0-9]{64})(?:\/([a-z0-9-]{1,30}))?$/);
  if(directory){if(req.method!=='GET')return new Response('Method not allowed',{status:405});return Response.json(await env.ROOMS.getByName('directory:'+directory[1]+':'+(directory[2]||'snakes')).listRooms(),{headers:lobbyHeaders(req,u)});}
  const match=u.pathname.match(/^\/ws\/([a-f0-9]{32})$/);
  if(match){if(!allowedOrigin(req,u))return new Response('Forbidden',{status:403});return env.ROOMS.getByName(match[1]).fetch(req);}
  if(req.method!=='GET'&&req.method!=='HEAD')return new Response('Method not allowed',{status:405});
  const path=u.pathname==='/'?'/index.html':u.pathname;
  if(assets[path])return new Response(assets[path],{headers:{'Content-Type':MIME[path.split('.').pop()]||'text/plain','Cache-Control':'no-store','X-Robots-Tag':'noindex'}});
  if(path!=='/friend-games.html'&&!/^\/(?:js|css|img|images|assets|audio|sounds|icons|fonts)\/[a-zA-Z0-9_./%()-]+$/.test(path)||path.includes('..'))return new Response('Not found',{status:404});
  let upstream=await fetch(SOURCE+path,{cf:{cacheTtl:3600,cacheEverything:true}});if(!upstream.ok)return new Response('Asset not found',{status:upstream.status});
  return new Response(upstream.body,{headers:{'Content-Type':MIME[path.split('.').pop()]||upstream.headers.get('Content-Type')||'application/octet-stream','Cache-Control':'public,max-age=3600','X-Robots-Tag':'noindex'}});
}};
