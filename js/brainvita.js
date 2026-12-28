/* Classic peg solitaire on the English 33-hole cross. Original implementation. */
(function () {
  'use strict';
  var dirs = [[-1,0],[1,0],[0,-1],[0,1]];
  function initial() {
    return Array.from({length:49}, function (_, i) {
      var r = Math.floor(i/7), c = i%7;
      return (r>=2 && r<=4) || (c>=2 && c<=4) ? (i===24 ? 0 : 1) : -1;
    });
  }
  function destinations(board, from) {
    if (board[from] !== 1) return [];
    var r = Math.floor(from/7), c = from%7;
    return dirs.map(function(d) {
      var rr=r+2*d[0], cc=c+2*d[1];
      if (rr<0 || rr>=7 || cc<0 || cc>=7) return -1;
      var to=rr*7+cc;
      return board[to]===0 && board[(from+to)/2]===1 ? to : -1;
    }).filter(function(i){return i>=0;});
  }
  function jump(board, from, to) {
    if (destinations(board,from).indexOf(to)<0) return null;
    var next=board.slice(); next[from]=0; next[(from+to)/2]=0; next[to]=1; return next;
  }
  function result(board) {
    var count=board.filter(function(v){return v===1;}).length;
    return {count:count, won:count===1 && board[24]===1, done:!board.some(function(_,i){return destinations(board,i).length>0;})};
  }
  // Allow the same pure rules to be exercised by the repository's Node tests.
  if (typeof module !== 'undefined' && module.exports) {module.exports={initial:initial,destinations:destinations,jump:jump,result:result};return;}
  var board=initial(), history=[], selected=-1;
  var grid=document.getElementById('bv-board'), status=document.getElementById('bv-status'), undo=document.getElementById('bv-undo');
  function render(message, focus) {
    var state=result(board), legal=destinations(board,selected);
    document.getElementById('bv-count').textContent=state.count;
    undo.disabled=!history.length;
    grid.innerHTML='';
    board.forEach(function(v,i) {
      if(v<0) return;
      var b=document.createElement('button'), r=Math.floor(i/7), c=i%7;
      b.type='button'; b.className='bv-hole'+(v?' filled':'')+(i===selected?' selected':'')+(legal.indexOf(i)>=0?' legal':'')+(i===24?' center':'');
      b.style.gridRow=r+1;b.style.gridColumn=c+1;
      b.dataset.hole=i;
      b.setAttribute('aria-label',(v?'Marble':'Empty hole')+' row '+(r+1)+', column '+(c+1)+(i===24?', center':''));
      b.setAttribute('aria-pressed',String(i===selected));
      b.disabled=state.done;
      b.addEventListener('click',function(){tap(i);});
      grid.appendChild(b);
    });
    status.textContent=state.won?'🏆 You win! One marble in the center.':state.done?(state.count===1?'One marble left! Try again to finish in the center.':'No more moves. '+state.count+' marbles left — undo or restart!'):(message || (selected>=0?'Choose a glowing empty hole to jump.':'Tap a marble. If it has one possible jump, it moves automatically.'));
    if(focus!==undefined){var target=grid.querySelector('[data-hole="'+focus+'"]');if(target&&!target.disabled)target.focus({preventScroll:true});}
  }
  function tap(i) {
    if(result(board).done)return;
    if(board[i]===1){
      var options=destinations(board,i);
      if(options.length===1){commitJump(i,options[0]);return;}
      selected=selected===i?-1:i;
      render(selected>=0&&!options.length?'That marble has no available jump. Try another.':null,i);
      return;
    }
    if(!commitJump(selected,i))render('Jump over exactly one adjacent marble, horizontally or vertically.',i);
  }
  function commitJump(from,to){
    var next=jump(board,from,to);
    if(!next)return false;
    history.push(board);board=next;selected=-1;render(null,to);
    return true;
  }
  undo.addEventListener('click',function(){if(history.length){board=history.pop();selected=-1;render('Last jump undone.');}});
  document.getElementById('bv-restart').addEventListener('click',function(){board=initial();history=[];selected=-1;render();});
  App.screens.brainvita={onShow:function(){render();}};
})();
