/* Host-authoritative rules for original Trick Sticks and Kettii games.
   State is plain JSON; remote players send actions, never dice or scores. */
(function (root) {
  'use strict';
  const GOAL = 36, marbleColors = ['#ff537c','#2f7fd8','#ffbd36','#5ac88a','#a275ee'];
  const rand = m => Math.floor(Math.random()*m);
  function init(game, players, seq = 1) {
    const n = players.length;
    if (!['ker','ket'].includes(game) || n < 2 || n > 4) throw Error('Invalid game or player count');
    const s = {game, players:players.map(p=>({id:p.id,name:p.name})), n, turn:0, seq,
      scores:Array(n).fill(0), finished:false, sticks:[], balls:[], pieces:[], dice:[], last:null};
    if (game === 'ker') {
      s.sticks = Array.from({length:24},(_,i)=>({id:i,y:141+Math.floor(i/3)*25,x:2+(i%3)*32.6,a:[-9,0,9][i%3],c:marbleColors[i%5],out:false}));
      s.balls = Array.from({length:30},(_,i)=>{
        const ids = s.sticks.map(v=>v.id), support=[];
        for (let j=0,count=2+rand(3);j<count;j++) support.push(ids.splice(rand(ids.length),1)[0]);
        return {id:i,x:13+(i%7)*11,y:20+Math.floor(i/7)*23,c:marbleColors[rand(5)],support,out:false};
      });
    } else s.pieces = Array.from({length:n},()=>[-1,-1,-1]);
    return s;
  }
  function legal(s,k,d) {
    if (!Number.isInteger(k) || k<0 || k>=3 || !Number.isInteger(d) || d<1 || d>6) return false;
    const v=s.pieces[s.turn][k];
    return v<0 ? d===6 : v<GOAL && v+d<=GOAL;
  }
  function next(s) { s.dice=[]; s.turn=(s.turn+1)%s.n; }
  function apply(s, player, a) {
    if (!s || !a || player<0 || player>=s.n || a.seq!==s.seq) return null;
    if (a.type==='again') return s.finished && player===0 ? init(s.game,s.players,s.seq+1) : null;
    if (s.finished || s.turn!==player) return null;
    const c=JSON.parse(JSON.stringify(s));
    c.seq++;
    if (s.game==='ker') {
      if (a.type!=='pull' || !Number.isInteger(a.id) || !c.sticks[a.id] || c.sticks[a.id].out) return null;
      c.sticks[a.id].out=true;
      const drops=c.balls.filter(b=>!b.out&&b.support.every(i=>c.sticks[i].out));
      drops.forEach(b=>b.out=true);
      c.scores[player]+=drops.length;
      c.last={type:'pull',id:a.id,player,drops:drops.map(b=>b.id)};
      if (c.balls.every(b=>b.out)) c.finished=true;
      else next(c);
    } else if (a.type==='roll') {
      if (s.dice.length) return null;
      c.dice=[rand(6)+1,rand(6)+1]; c.last={type:'roll',player,dice:c.dice.slice()};
    } else if (a.type==='move') {
      if (!Number.isInteger(a.die)||a.die<0||a.die>=s.dice.length||!legal(s,a.piece,s.dice[a.die])) return null;
      const v=c.pieces[player][a.piece];
      c.pieces[player][a.piece]=v<0?0:v+c.dice[a.die]; c.dice.splice(a.die,1);
      c.scores[player]=c.pieces[player].filter(x=>x===GOAL).length;
      c.last={type:'move',player};
      if (c.scores[player]===3) { c.finished=true; c.dice=[]; }
      else if (!c.dice.length) next(c);
    } else if (a.type==='pass') {
      if (!s.dice.length || s.dice.some(d=>s.pieces[player].some((_,k)=>legal(s,k,d)))) return null;
      c.last={type:'pass',player}; next(c);
    } else return null;
    return c;
  }
  const api={init,apply,legal};
  if(typeof module==='object'&&module.exports)module.exports=api;
  else root.FriendRules=api;
})(typeof window==='undefined'?globalThis:window);
