/* The approved local games stay in their own view. Online play uses the same
   room lobby and native/online transport as the rest of Ananya Games. */
(function () {
  'use strict';
  const games={tricksticks:{key:'ker',title:'Trick Sticks',intro:'Pull a stick carefully. The fewest marbles wins!'},
    kettii:{key:'ket',title:'Kettii',intro:'Race all three pieces home!'}};
  Object.keys(games).forEach(id=>{
    const cfg=games[id], frame=document.getElementById('frame-'+id), tag=frame.parentNode.querySelector('.tb-tag');
    const menu=document.createElement('div'), room=document.createElement('div'), local=document.createElement('div');
    menu.append(room,local); frame.parentNode.insertBefore(menu,frame);
    let mode='', state=null, players=[], retry=null, active=false, loaded=false;
    const net=App.Net;
    function stopRetry(){clearTimeout(retry); retry=null;}
    function message(data){if(loaded&&active)frame.contentWindow.postMessage(data,'*');}
    function update(){
      if(!state)return;
      const i=state.players.findIndex(p=>p.id===net.me.id);
      tag.textContent=state.finished?'Game over':i===state.turn?'Your turn':state.players[state.turn].name+"'s turn";
      message({type:'ag-online-state',state,me:i,host:net.isHost()});
    }
    function sync(){
      if(!active||mode!=='online'||state)return;
      net.send({t:'ag-ready'}); retry=setTimeout(sync,1800);
    }
    function showFrame(online){
      loaded=false; menu.style.display='none';frame.style.display='';
      frame.src='friend-games.html?v=rooms1&game='+cfg.key+(online?'&online=1':'');
    }
    function clear(){
      stopRetry(); state=null; players=[]; mode=''; loaded=false;
      net.leaveRoom();frame.src='about:blank';frame.style.display='none';
    }
    function lobby(note){
      clear(); menu.style.display='';tag.textContent='2–4 players';
      local.innerHTML='<div class="q-card net-card"><h3>Play on one device</h3><p class="q-intro">Share the screen with nearby friends.</p><button class="btn alt ag-local">Pass and play</button></div>';
      local.querySelector('button').onclick=()=>{net.leaveRoom();mode='local';showFrame(false);};
      net.room(room,id,cfg.title,cfg.intro+' Play on separate phones or computers.',{
        onStart(ps){
          players=ps;mode='online';showFrame(true);
          if(net.isHost()) {state=FriendRules.init(cfg.key,ps);broadcast();}
          else sync();
        },
        onMessage(m,from){
          if(!active||mode!=='online')return;
          if(net.isHost()){
            const i=players.findIndex(p=>p.id===from);
            if(i<0)return;
            if(m.t==='ag-ready'&&state)net.sendTo(from,{t:'ag-state',state});
            else if(m.t==='ag-action')apply(i,m.action,from);
          }else if(m.t==='ag-state'&&from===players[0]?.id&&m.state?.game===cfg.key&&(!state||m.state.seq>=state.seq)){
            stopRetry();state=m.state;update();
          }
        },
        onLeft(p){setTimeout(()=>{if(active&&mode==='online')lobby((p.name||'A player')+' left the game. Please start a new game.');},0);},
        onClosed(){if(active&&mode==='online')lobby('The connection closed. Please start or join a new game.');}
      },{max:4});
      if(note){const banner=document.createElement('p');banner.className='dq-banner';banner.textContent=note;room.prepend(banner);}
    }
    function broadcast(){net.send({t:'ag-state',state});update();}
    function apply(i,a,from){
      const next=FriendRules.apply(state,i,a);
      if(next){state=next;broadcast();}
      else if(from&&state)net.sendTo(from,{t:'ag-state',state});
      else update();
    }
    frame.addEventListener('load',()=>{
      if(!active||mode===''||frame.getAttribute('src')==='about:blank')return;
      loaded=true;
      message({type:'ag-player-names',names:App.playerNames()});
      if(mode==='online')update();
    });
    window.addEventListener('message',e=>{
      if(!active||e.source!==frame.contentWindow||!e.data||mode!=='online')return;
      if(e.data.type==='ag-online-ready'){loaded=true;update();return;}
      if(e.data.type==='ag-online-refresh'){if(net.isHost())update();else net.send({t:'ag-ready'});return;}
      if(e.data.type!=='ag-online-action'||!state)return;
      const a=e.data.action;
      if(!a||a.seq!==state.seq){update();return;}
      const i=players.findIndex(p=>p.id===net.me.id);
      if(net.isHost())apply(i,a);
      else if(i===state.turn&&!state.finished)net.send({t:'ag-action',action:a});
      else update();
    });
    App.screens[id]={onShow(){active=true;lobby();},onHide(){active=false;clear();}};
  });
})();
