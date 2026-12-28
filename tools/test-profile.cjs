const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm'),assert=require('node:assert/strict');
const base=fs.existsSync(path.join(__dirname,'../app/src/main/assets/js/app.js'))?path.join(__dirname,'../app/src/main/assets'):path.join(__dirname,'..');
const read=p=>fs.readFileSync(path.join(base,p),'utf8');
function device(data={}){
 const elements={},todos=[],sent=[],hosts=[];
 function el(id){return elements[id]||=( {id,innerHTML:'',value:'',textContent:'',style:{setProperty(){}},classList:{hidden:true,add(k){if(k==='hidden')this.hidden=true},remove(k){if(k==='hidden')this.hidden=false},contains(k){return k==='hidden'&&this.hidden}},addEventListener(k,fn){this[k]=fn},removeEventListener(k){delete this[k]},querySelector(q){return el(id+q)},setAttribute(){},getAttribute(){return 'wordle'}})}
 const tile={getAttribute:()=> 'wordle',querySelector:q=>q==='.gc-text b'?{textContent:'Wordle'}:{outerHTML:'<div></div>'}};
 const ctx={document:{getElementById:el,querySelectorAll:q=>q==='.home-shelf .game-card'?[tile]:[]},localStorage:{getItem:k=>data[k]??null,setItem:(k,v)=>data[k]=v},navigator:{},setTimeout:fn=>{todos.push(fn);return todos.length},clearTimeout(){}};ctx.window=ctx;vm.createContext(ctx);
 vm.runInContext(read('js/app.js'),ctx);
 Object.assign(ctx.App,{netLink:{close(){},host:n=>hosts.push(n),myIp:()=> 'ABCD12',discover(){},send:m=>sent.push(JSON.parse(m)),sendTo:(c,m)=>sent.push(JSON.parse(m)),setMaxPeers(){},settle(){}},netMode:()=> 'online',netCanChoose:false});
 vm.runInContext(read('js/net.js'),ctx);todos.shift()();
 return {ctx,el,data,hosts,sent,click:(e,cls)=>e.click({target:{closest:()=>({classList:{contains:x=>x===cls}})}})};
}
const d=device();assert.match(d.el('modal-body').innerHTML,/What should we call you/);
d.el('modal-body.ag-name').value='Fox & Co';d.el('modal-body#ag-save-name').onclick();
assert.equal(d.ctx.App.Net.me.name,'Fox & Co');assert.equal(d.ctx.App.playerName(1),'Player 2');
d.data['ag.player.names']='["Old guest","Old guest 2"]';
const reload=device(d.data);assert.equal(reload.el('modal').classList.hidden,true);assert.equal(reload.ctx.App.playerName(0),'Fox & Co');assert.equal(reload.ctx.App.playerName(1),'Player 2');
reload.el('player-settings').click();reload.el('modal-body.ag-name').value='New Fox';reload.el('modal-body#ag-save-name').onclick();
const app=reload.ctx.App, e=reload.el('lobby');app.Net.lobby(e,'seabattle','Sea Battle','Intro',{});assert.match(e.innerHTML,/Playing as <b>New Fox/);assert.doesNotMatch(e.innerHTML,/class="net-name"/);
reload.click(e,'net-go');assert.match(reload.hosts[0],/^New Fox~seabattle~/);
app.Net.leave();
const room=reload.el('room');app.Net.room(room,'ludo','Ludo','Intro',{});assert.match(room.innerHTML,/Playing as <b>New Fox/);reload.click(room,'rm-host');
const guest=device({'ag.net.name':'"Owl"','ag.net.id':'"guest123"'});const ge=guest.el('room');guest.ctx.App.Net.room(ge,'ludo','Ludo','Intro',{});guest.click(ge,'rm-join');guest.ctx.App.Net.roomEvent({e:'connected',c:1});const hello=guest.sent.find(m=>m.t==='n:hello');assert.equal(hello.name,'Owl');
app.Net.roomEvent({e:'msg',c:1,data:JSON.stringify(hello)});
assert.deepEqual(Array.from(app.Net.players(),p=>p.name),['New Fox','Owl']);
const skipped=device();skipped.el('modal-body#ag-skip-name').onclick();assert.equal(skipped.ctx.App.Net.me.name,'Player');assert.equal(device(skipped.data).el('modal').classList.hidden,true);
const migrated=device({'ag.net.name':'"Prior name"'});assert.equal(migrated.el('modal').classList.hidden,true);
console.log('First prompt, save/edit, migration, skip, generic local guests, pair lobby, separate-device room roster passed');
