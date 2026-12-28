const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const base=fs.existsSync(path.join(__dirname,'../app/src/main/assets/js/friendrules.js'))?path.join(__dirname,'../app/src/main/assets/js'):path.join(__dirname,'../js');
const {init,apply,legal}=require(path.join(base,'friendrules.js'));
const ps=Array.from({length:4},(_,i)=>({id:'p'+i,name:'Player '+(i+1)}));
for(let count=2;count<=4;count++){
  for(let run=0;run<20;run++){
    let s=init('ker',ps.slice(0,count));
    assert.equal(s.balls.length,30);
    assert.equal(apply(s,1,{type:'pull',id:0,seq:s.seq}),null);
    while(!s.finished){
      const id=s.sticks.find(v=>!v.out).id, before=s;
      s=apply(s,s.turn,{type:'pull',id,seq:s.seq});
      assert(s); assert.equal(before.sticks[id].out,false);
      assert.equal(s.scores.reduce((a,b)=>a+b,0)+s.balls.filter(b=>!b.out).length,30);
      assert.equal(apply(s,s.turn,{type:'pull',id,seq:before.seq}),null);
    }
    assert.equal(s.scores.reduce((a,b)=>a+b,0),30);
    assert.equal(apply(s,1,{type:'again',seq:s.seq}),null);
    assert.equal(apply(s,0,{type:'again',seq:s.seq}).scores.every(v=>v===0),true);
  }
  let s=init('ket',ps.slice(0,count));let steps=0;
  assert.equal(apply(s,1,{type:'roll',seq:s.seq}),null);
  while(!s.finished&&steps++<20000){
    const player=s.turn;let a={type:'roll',seq:s.seq};
    if(s.dice.length){
      a.type='pass';
      outer:for(let die=0;die<s.dice.length;die++)for(let piece=0;piece<3;piece++)if(legal(s,piece,s.dice[die])){a={type:'move',die,piece,seq:s.seq};break outer;}
      assert.equal(apply(s,player,{type:'roll',seq:s.seq}),null);
    }
    s=apply(s,player,a);assert(s);assert(s.pieces.flat().every(v=>v>=-1&&v<=36));
    assert(s.scores.every((v,i)=>v===s.pieces[i].filter(x=>x===36).length));
  }
  assert(s.finished);assert.equal(s.scores[s.turn],3);
}
console.log('60 complete Trick Sticks rounds and 2-, 3-, 4-player Kettii rounds passed; illegal turns, duplicate actions, score totals and restart verified.');
