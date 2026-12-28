(function(){
'use strict';
// Axial coordinates on a radius-four hexagon. Directions follow the clock.
const dirs=[[1,0],[0,1],[-1,1],[-1,0],[0,-1],[1,-1]], cells=[], ids=new Map()
for(let r=-4;r<=4;r++)for(let q=-4;q<=4;q++)if(Math.abs(q+r)<=4){
  ids.set(`${q},${r}`,cells.length)
  cells.push({q,r,x:180+36*(q+r/2),y:164+31.18*r})
}
const near=cells.map(({q,r})=>dirs.map(([a,b])=>ids.get(`${q+a},${r+b}`)))
const line=(group)=>group.length===1||[0,1,2].some(d=>group.some(i=>{
  for(let j=1;j<group.length;j++){i=near[i][d];if(!group.includes(i))return false}
  return true
}))
function opening(ps,prev){
  let board=cells.map(({r,q})=>r<-2||r===-2&&q>=0&&q<=2?1:r>2||r===2&&q>=-2&&q<=0?0:-1)
  const start=prev?1-prev.start:0
  return {ps,board,start,turn:start,score:[0,0],winner:-1,over:false}
}
function legal(s,g,d){
  if(!Array.isArray(g)||!g.length||g.length>3||new Set(g).size!==g.length||
    !Number.isInteger(d)||!dirs[d]||g.some(i=>!Number.isInteger(i)||s.board[i]!==s.turn)||!line(g))return null
  const dst=g.map(i=>near[i][d])
  if(dst.includes(undefined))return null
  const front=dst.filter(i=>!g.includes(i)), pushed=[]
  if(front.length>1){
    if(front.some(i=>s.board[i]!==-1))return null
  }else{
    let k=front[0]
    while(k!==undefined&&s.board[k]===1-s.turn){
      pushed.push(k); k=near[k][d]
    }
    if(pushed.length>=g.length||s.board[k]===s.turn)return null
  }
  return {dst,pushed,out:pushed.some(i=>near[i][d]===undefined)}
}
function end(s,w){s.over=true;s.winner=w;return s}
function move(s,i,a){
  if(a.type==='gone')return end(s,s.ps.findIndex(p=>p.id!==a.id))
  if(s.over||i!==s.turn)return s
  const m=legal(s,a.g,a.d)
  if(!m)return s
  a.g.forEach(k=>s.board[k]=-1)
  m.pushed.forEach(k=>{const out=near[k][a.d];if(out!==undefined)s.board[out]=1-i})
  m.dst.forEach(k=>s.board[k]=i)
  s.last=m.dst
  s.motion={d:a.d,group:a.g,pushed:m.pushed,player:i}
  s.turn=1-i
  if(m.out&&++s.score[i]===6)end(s,i)
  return s
}
function hexBot(s){
  let best=-Infinity,action
  const dist=i=>{const {q,r}=cells[i];return Math.max(Math.abs(q),Math.abs(r),Math.abs(q+r))}
  const level=(s.opts&&s.opts.skill)||'medium'
  function consider(g){
    for(let d=0;d<6;d++){
      const m=legal(s,g,d)
      if(!m)continue
      let value=Math.random()*(level==='easy'?20:level==='medium'?4:1)
      value+=100*Number(m.out)+m.pushed.length*6+g.length*.25
      if(level!=='easy')value+=g.reduce((v,k,j)=>v+dist(k)-dist(m.dst[j]),0)
      if(level==='hard'){
        const copy=move({...s,board:s.board.slice(),score:s.score.slice()},s.turn,{g,d})
        for(const k of m.dst)for(const n of near[k]){
          if(n===undefined)value-=.7
          else if(copy.board[n]===s.turn)value+=.45
        }
      }
      if(value>best){best=value;action={g,d}}
    }
  }
  s.board.forEach((v,i)=>{
    if(v!==s.turn)return
    consider([i])
    for(let d=0;d<3;d++){
      let j=near[i][d]
      if(s.board[j]!==v)continue
      consider([i,j]);let k=near[j][d]
      if(s.board[k]===v)consider([i,j,k])
    }
  })
  return action
}
// Tightrope uses a fixed board coordinate system. Only the host resolves balance.
const dist=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y)
const palette=['#eb485c','#348fef','#ffc538','#20bd88']
function webStart(ps,prev){
  let pegs=[]
  for(let y=0;y<6;y++)for(let x=0;x<6;x++)pegs.push({x:30+x*60,y:30+y*60})
  for(let i=pegs.length-1;i>0;i--){let j=Math.floor(Math.random()*(i+1));[pegs[i],pegs[j]]=[pegs[j],pegs[i]]}
  pegs=pegs.slice(0,(9-ps.length)*ps.length)
  const start=0
  return {ps,pegs,bands:[],cups:ps.map(p=>[...Array(6).fill(p.color),p.color+4]),balls:[],turn:start,start,over:false,winner:-1,passes:0,round:0,phase:'bands'}
}
function polygon(s,g){
  if(!Array.isArray(g)||g.length<3||g.length>s.pegs.length||new Set(g).size!==g.length||
    g.some(i=>!Number.isInteger(i)||!s.pegs[i]))return null
  const x=g.reduce((v,i)=>v+s.pegs[i].x,0)/g.length,y=g.reduce((v,i)=>v+s.pegs[i].y,0)/g.length
  const angle=i=>Math.atan2(s.pegs[i].y-y,s.pegs[i].x-x)
  const order=g.slice().sort((i,j)=>angle(i)-angle(j))
  let area=0
  order.forEach((k,j)=>{let a=s.pegs[k],b=s.pegs[order[(j+1)%g.length]];area+=a.x*b.y-a.y*b.x})
  return area>100?order:null
}
function randomBand(s){
  let g
  do{
    let ids=s.pegs.map((_,i)=>i)
    g=polygon(s,Array.from({length:3},()=>ids.splice(Math.floor(Math.random()*ids.length),1)[0]))
  }while(!g)
  return g
}
function segments(s,fn){
  s.bands.forEach(({g,c})=>g.forEach((i,k)=>fn(s.pegs[i],s.pegs[g[(k+1)%g.length]],c)))
}
const radius=c=>c>=4?16:11
function support(s,b){
  const r=radius(b.c)
  let rails=0,nearPeg=false,neighbors=0,stack=0
  segments(s,(a,z)=>{
    const dx=z.x-a.x,dy=z.y-a.y
    const t=Math.min(1,Math.max(0,((b.x-a.x)*dx+(b.y-a.y)*dy)/(dx*dx+dy*dy)))
    if(dist(b,{x:a.x+t*dx,y:a.y+t*dy})<r*.85)rails++
  })
  for(const p of s.pegs)if(dist(p,b)<r+8)nearPeg=true
  for(const p of s.balls){
    const gap=dist(p,b)
    if(gap<r+radius(p.c)+3)neighbors++
    if(gap<radius(p.c)*.85)stack=Math.max(stack,p.z+1)
  }
  return {rails,stack,stable:stack?stack<=2&&b.c<4:rails>=2||rails>=1&&(nearPeg||neighbors>0)||neighbors>=3}
}
function place(s,i,a){
  const cup=s.cups[i],c=cup.splice(a.slot,1)[0],b={x:a.x,y:a.y,c,z:0}
  const test=support(s,b)
  b.z=test.stack
  const fallen=[]
  if(test.stable)s.balls.push(b)
  else {
    fallen.push(b)
    // A bad landing knocks loose nearby marbles and anything stacked on them.
    for(let j=s.balls.length-1;j>=0;j--){
      const p=s.balls[j]
      if(dist(b,p)<radius(c)+radius(p.c)-2)fallen.push(...s.balls.splice(j,1))
    }
    for(let j=0;j<s.balls.length;){
      const p=s.balls[j]
      if(p.z&&fallen.some(f=>p.z>f.z&&dist(p,f)<radius(f.c)))fallen.push(...s.balls.splice(j,1))
      else j++
    }
  }
  fallen.forEach(v=>{if(v.c<4)cup.push(v.c)})
  s.last=b
  s.fell=!!fallen.length
  s.note=fallen.length?`${fallen.length} fell · ${fallen.filter(v=>v.c<4).length} to cup`:'Balanced!'
}
function webAct(s,i,a){
  const n=s.ps.length
  if(a.type==='gone'){s.note='Player left · round closed';return end(s,-1)}
  if(i!==s.turn||s.over)return s
  if(s.phase==='bands'){
    if(a.type==='auto'&&i===s.start&&s.bands.length===0){
      while(s.phase==='bands')webAct(s,s.turn,{type:'band',g:randomBand(s)})
      return s
    }
    if(a.type!=='band')return s
    const g=polygon(s,a.g)
    if(!g)return s
    s.bands.push({c:s.ps[i].color,g})
    if(s.bands.length===n*(7-n))s.phase='play'
  }else{
    if(a.type==='pass'){s.passes++;s.last=null;s.note='Passed'}
    else if(a.type==='place'&&Number.isInteger(a.slot)&&s.cups[i][a.slot]!=null&&
      [a.x,a.y].every(v=>Number.isFinite(v)&&v>=16&&v<=344)){
      place(s,i,a);s.passes=0
    }else return s
  }
  s.turn=(i+1)%n
  if(s.turn===s.start&&s.phase==='play'){
    const min=Math.min(...s.cups.map(c=>c.length))
    if(min===0||s.passes===n){
      s.winners=s.cups.map((c,j)=>c.length===min?j:-1).filter(j=>j>=0)
      end(s,s.winners[0])
    }
    s.passes=0;s.round++
  }
  return s
}
function webBot(s){
  if(s.phase==='bands')return {type:'band',g:randomBand(s)}
  const slot=0,c=s.cups[s.turn][slot]
  let candidates=[]
  segments(s,(p,q)=>{
    for(let t=.08;t<1;t+=.13)candidates.push({x:p.x+t*(q.x-p.x),y:p.y+t*(q.y-p.y),c})
  })
  const safe=candidates.filter(p=>s.balls.every(b=>dist(p,b)>radius(c)+radius(b.c)-2)&&support(s,p).stable)
  return safe.length?{type:'place',slot,...safe[Math.floor(Math.random()*safe.length)]}:{type:'pass'}
}
if(typeof document==='undefined'){module.exports={opening,move,legal,hexBot,webStart,webAct,webBot,support,cells,near};return}
const style=document.createElement('style')
style.textContent=`
.m-board{margin:auto;width:min(100%,52vh,470px);touch-action:none;display:block;border-radius:22px;box-shadow:0 5px 0 #102a39,0 9px 16px #1232}
.m-play{text-align:center;padding:0 6px 18px}
.m-hint{min-height:32px;display:grid;place-items:center;font-size:14px;font-weight:700;margin:7px auto}
.m-row{display:flex;flex-wrap:wrap;justify-content:center;gap:5px;margin:9px auto;align-items:center}
.m-row button,.m-player{border:none;border-radius:14px;background:#e9edf6;color:#1a3046;font:inherit;font-weight:bold;font-size:14px;padding:8px}
.m-row button{min-width:41px;min-height:41px;cursor:pointer;touch-action:manipulation}
.m-row button:disabled{opacity:.42}
.m-row .m-sel,.m-player.m-sel{color:white;background:#164d60;box-shadow:0 0 0 2px #4bd9b8}
.m-dot{display:inline-block;width:15px;height:15px;border-radius:50%;vertical-align:middle;margin-right:4px;box-shadow:inset -2px -3px 4px #0005,0 0 0 1px #50687c}
.m-row .m-dir{font-size:23px;padding:4px}
.m-board.m-pop{animation:marbleIn .2s ease-out}
@keyframes marbleIn{from{transform:translateY(-3px)}to{transform:none}}
`
document.head.appendChild(style)
function register(web){
  const id=web?'tightrope':'abalone',title=web?'Tightrope':'Abalone'
  const el=k=>document.getElementById(id+'-'+k)
  let root,api,canvas,ctx,s,me,host,selection=[],slot=0,aim=null,down=null,angle=0,busy=false,timeout
  const colors=web?palette:['#222b44','#f4f6ff']
  const myTurn=()=>!s.over&&s.turn===me&&!busy
  const row=klass=>root.querySelector('.m-'+klass)
  const button=(cmd,label,ok=true,cls='')=>`<button class="${cls}" data-cmd="${cmd}" ${ok?'':'disabled'}>${label}</button>`
  const dot=c=>`<i class="m-dot" style="background:${c}"></i>`
  function disc(x,y,r,fill,stroke,width=1){
    ctx.beginPath();ctx.arc(x,y,r,0,Math.PI*2);ctx.fillStyle=fill;ctx.fill()
    if(stroke){ctx.strokeStyle=stroke;ctx.lineWidth=width;ctx.stroke()}
  }
  function ball(x,y,r,col){
    disc(x+1,y+3,r,'#071b2b88')
    const g=ctx.createRadialGradient(x-r*.36,y-r*.46,0,x,y,r)
    g.addColorStop(0,'#fff');g.addColorStop(.32,col);g.addColorStop(.7,col);g.addColorStop(1,'#111c36')
    disc(x,y,r,g,'#ffffff70',.7)
  }
  let frame=0
  function animate(){
    cancelAnimationFrame(frame)
    if(!s.last||window.matchMedia('(prefers-reduced-motion: reduce)').matches)return
    const start=performance.now(),duration=web?280:190
    function step(now){
      const t=Math.min(1,Math.max(0,(now-start)/duration))
      paint(1-(1-t)**2)
      if(t<1)frame=requestAnimationFrame(step)
    }
    step(start)
  }
  function paint(progress=1){
    const bg=ctx.createLinearGradient(0,0,360,350)
    bg.addColorStop(0,web?'#244665':'#15605c');bg.addColorStop(1,web?'#11192e':'#082b37')
    ctx.fillStyle=bg;ctx.fillRect(0,0,360,360)
    if(!web){
      const m=progress<1&&s.motion
      const moving=m?m.group.concat(m.pushed):[]
      const targets=moving.map(k=>near[k][m.d])
      cells.forEach(({x,y},k)=>{
        const selected=selection.includes(k)
        disc(x,y,16,'#092531',selected?'#ffdb69':(s.last||[]).includes(k)?'#45edc6':'#568787',selected?3:1)
        if(s.board[k]>=0&&!targets.includes(k))ball(x,y,13,colors[s.board[k]])
      })
      if(m){
        const [a,b]=dirs[m.d]
        moving.forEach(k=>{
          const {x,y}=cells[k]
          ball(x+36*(a+b/2)*progress,y+31.18*b*progress,13,colors[m.group.includes(k)?m.player:1-m.player])
        })
      }
      ctx.fillStyle='#b6f7ea';ctx.textAlign='center';ctx.font='bold 11px sans-serif'
      ctx.fillText('FIRST TO SIX',180,322)
      for(let j=0;j<2;j++)for(let k=0;k<6;k++){
        const x=54+j*152+k*20
        if(k<s.score[j])ball(x,339,7,colors[1-j]);else disc(x,339,6,'#031922','#407678')
      }
      return
    }
    ctx.save();ctx.translate(180,180);ctx.rotate(angle);ctx.translate(-180,-180)
    for(let x=30;x<=330;x+=60)for(let y=30;y<=330;y+=60)disc(x,y,5,'#0b152b','#426282')
    function rail(a,b,col){
      ctx.beginPath();ctx.moveTo(a.x,a.y);ctx.lineTo(b.x,b.y);ctx.strokeStyle=col;ctx.lineWidth=3;ctx.stroke()
    }
    segments(s,(a,b,c)=>rail(a,b,palette[c]+'bd'))
    const g=polygon(s,selection)||selection
    if(g.length>1)g.forEach((k,j)=>rail(s.pegs[k],s.pegs[g[(j+1)%g.length]],'#fff'))
    s.pegs.forEach(({x,y},j)=>{
      disc(x,y+3,8,'#081527');disc(x,y,7,'#dfb581',selection.includes(j)?'#4affdb':'#ffe5bf',selection.includes(j)?4:1)
    })
    s.balls.forEach((b,j)=>{
      const drop=s.last&&!s.fell&&j===s.balls.length-1?1-progress:0
      ball(b.x,b.y-b.z*6-30*drop,radius(b.c),palette[b.c%4])
    })
    if(s.fell&&s.last&&progress<1){
      ctx.globalAlpha=1-progress
      ball(s.last.x,s.last.y+30*progress,radius(s.last.c),palette[s.last.c%4])
      ctx.globalAlpha=1
    }
    if(aim){
      let c=s.cups[me][slot],test=support(s,{...aim,c})
      disc(aim.x,aim.y,radius(c)+4,'#ffffff30',test.stable?'#66ffbb':'#ffa460',3)
      ctx.globalAlpha=.75;ball(aim.x,aim.y,radius(c),palette[c%4]);ctx.globalAlpha=1
    }
    ctx.restore()
  }
  function render(){
    const bands=web&&s.phase==='bands',mine=myTurn()
    row('players').innerHTML=s.ps.map((p,j)=>`<span class="m-player ${!s.over&&s.turn===j?'m-sel':''}">${dot(colors[web?p.color:j])}${App.esc(p.name)+(j===me?' (you)':'')} · ${web?s.cups[j].length:s.score[j]+'/6'}</span>`).join('')
    let hint=busy?'Waiting for the board…':!mine?`${s.ps[s.turn].name} is playing`:!web?'Select 1–3 in a line, then choose a direction':bands?`Band ${s.bands.length+1} of ${s.ps.length*(7-s.ps.length)} · Tap 3 or more pegs`:'Pick a marble and drag it onto the web'
    if(s.over)hint=s.winner<0?s.note:'🏆 '+(s.winners||[s.winner]).map(j=>s.ps[j].name+(j===me?' (you)':'')).join(' & ')+(s.winners&&s.winners.length>1?' tie!':' · Winner!')
    else if(web&&s.note)hint=s.note+' · '+hint
    row('hint').textContent=hint
    let controls=''
    if(!s.over){
      if(!web){
        controls=['→','↘','↙','←','↖','↗'].map((v,d)=>button('d'+d,v,mine&&legal(s,selection,d),'m-dir')).join('')+button('clear','Clear')
      }else if(bands){
        controls=button('band','Stretch band',mine&&polygon(s,selection))+button('clear','Clear')
        if(!s.bands.length&&mine)controls+=button('auto','Quick web')
      }else{
        controls=s.cups[me].map((c,k)=>button('c'+k,dot(palette[c%4])+(c>=4?'Big':''),mine,k===slot?'m-sel':'')).join('')+
          '<div style="flex-basis:100%"></div>'+button('place','Place',mine&&aim)+button('pass','Pass',mine)+button('rotate','Rotate ↻')
      }
    }
    row('controls').innerHTML=controls
    row('footer').innerHTML=(s.over&&host?button('again','Play again'):'')+button('leave','Leave')
    paint()
  }
  function send(a){
    if(!myTurn()&&a.type!=='again')return
    if(!host){
      busy=true;render()
      clearTimeout(timeout)
      timeout=setTimeout(()=>{busy=false;render()},6000)
    }
    api.act(a)
  }
  function point(e){
    const rect=canvas.getBoundingClientRect(),x=(e.clientX-rect.left)*360/rect.width-180,y=(e.clientY-rect.top)*360/rect.height-180
    return {x:180+x*Math.cos(angle)+y*Math.sin(angle),y:180+y*Math.cos(angle)-x*Math.sin(angle)}
  }
  function target(p){
    const clamp=x=>Math.max(16,Math.min(344,Math.round(x)))
    aim={x:clamp(p.x),y:clamp(p.y)}
  }
  function tap(p){
    cancelAnimationFrame(frame)
    if(web&&s.phase==='play'){target(p);render();return}
    const points=web?s.pegs:cells
    const k=points.findIndex(v=>dist(v,p)<(web?24:18))
    if(k<0||(!web&&s.board[k]!==me))return
    if(selection.includes(k))selection=selection.filter(v=>v!==k)
    else if(!web&&(selection.length>=3||!line([...selection,k])))selection=[k]
    else selection.push(k)
    render()
  }
  function mount(node,gameApi){
    root=node;api=gameApi
    node.innerHTML='<div class="m-play"><div class="m-row m-players"></div><canvas class="m-board" width="720" height="720"></canvas><div class="m-hint" aria-live="polite"></div><div class="m-row m-controls"></div><div class="m-row m-footer"></div></div>'
    canvas=row('board');ctx=canvas.getContext('2d');ctx.scale(2,2)
    canvas.onpointerdown=e=>{
      if(!myTurn())return
      cancelAnimationFrame(frame)
      canvas.setPointerCapture(e.pointerId);down=point(e)
      if(web&&s.phase==='play'){target(down);paint()}
    }
    canvas.onpointermove=e=>{if(down&&web&&s.phase==='play'){target(point(e));paint()}}
    canvas.onpointercancel=()=>{down=null}
    canvas.onpointerup=e=>{
      if(!down||!myTurn())return
      let p=point(e),start=down;down=null
      if(!web&&dist(p,start)>22){
        if(!selection.length)tap(start)
        const d=(Math.round(Math.atan2(p.y-start.y,p.x-start.x)*3/Math.PI)+6)%6
        if(legal(s,selection,d))send({g:selection,d})
      }else tap(p)
    }
    node.onclick=e=>{
      const b=e.target.closest('button[data-cmd]')
      if(!b||b.disabled)return
      const cmd=b.dataset.cmd
      if(cmd==='leave'){clearTimeout(timeout);cancelAnimationFrame(frame);api.leave();return}
      if(cmd==='clear')selection=[]
      else if(cmd==='rotate')angle=(angle+Math.PI/2)%(Math.PI*2)
      else if(cmd[0]==='c')slot=Number(cmd.slice(1))
      else if(cmd[0]==='d')return send({g:selection,d:Number(cmd.slice(1))})
      else if(cmd==='place')return send({type:cmd,slot,...aim})
      else return send({type:cmd,g:selection})
      render()
    }
  }
  const game=App.TurnGame({
    id,title,pickTitle:'Pick your marble',pickIcon(ctx,x,y,r,c){
      const g=ctx.createRadialGradient(x-14,y-16,1,x,y,r)
      g.addColorStop(0,'white');g.addColorStop(.4,c);g.addColorStop(1,'#192238')
      ctx.beginPath();ctx.arc(x,y,r,0,Math.PI*2);ctx.fillStyle=g;ctx.fill()
    },body:el('body'),tag:el('tag'),max:web?4:2,roomBots:web,tagText:web?'2–4 players':'2 players',
    intro:web?'Balance your marbles. Empty your cup first.':'Push six rival marbles over the edge.',
    colors:(web?['Red','Blue','Yellow','Green']:['Black','White']).map((name,i)=>({name,hex:colors[i]})),
    seat:web?undefined:ps=>ps.slice().sort((a,b)=>a.color-b.color),
    options:web?[]:[{key:'skill',label:'Computer level',def:'medium',choices:[['easy','Easy'],['medium','Medium'],['hard','Hard']]}],
    init:web?webStart:opening,act:web?webAct:move,bot:web?webBot:hexBot,mount,
    draw(state,index,flags){
      clearTimeout(timeout);s=state;me=index;host=flags.host;busy=false;selection=[];slot=0;aim=down=null
      render();animate()
    }
  })
  el('help').onclick=()=>App.modal(`<h2>${title}</h2>`+(web?
    '<p>Have the youngest player host. Pick colours and take turns clockwise in roster order. Pegs are scattered for you. With 2, 3 or 4 players each gets 7, 6 or 5 pegs and 5, 4 or 3 bands.</p><p>Tap at least three pegs and stretch a band, or choose Quick web on the first turn. Tap a cup marble, drag on the board, then press Place. Green means supported. Aim at crossings or near a peg on a band. Small marbles stack up to three high.</p><p>Collect fallen marbles of any colour. Big ones go back in the box. Empty your cup to win after everyone finishes the round. If everyone passes in one round, fewest left wins. Ties count.</p>':
    '<p>Black starts. Tap up to three neighbouring marbles in a straight line. Swipe or press a lit arrow to move one space. A sideways move needs all destinations free.</p><p>Push in line with two against one or three against one or two. The space beyond must be free or off the board. Push six opponents out to win. The starting side switches on a rematch.</p>'))
  App.screens[id]={onShow:()=>game.show(),onHide:()=>{clearTimeout(timeout);cancelAnimationFrame(frame);game.hide()},homeSub:()=>web?'Balance the web':'Push six out'}
}
register(false);register(true)
})();

