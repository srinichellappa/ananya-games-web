const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict');
function run(mode){
 let events=[],joined=[],callbacks={},el={innerHTML:'',addEventListener(k,fn){callbacks[k]=fn;},removeEventListener(){},querySelector(){return null;}};
 const App={Store:{get:(k,d)=>k==='net.id'?'guest001':d,set(){}},esc:String,playerNames:()=>['Guest'],vibrate(){},netCanChoose:true,netMode:()=>mode,WifiDirectNet:{},FamilyWifi:{ready:()=>true,manage(){}},OnlineNet:{legacyCode:()=>'ABC234'},netLink:{close(){},host(s){events.push(s)},discover(g){events.push(g)},myIp:()=>'',setMaxPeers(){},join:n=>joined.push(n)}};
 const c={App,setTimeout,clearTimeout};c.window=c;vm.createContext(c);vm.runInContext(fs.readFileSync(require('node:path').join(__dirname,'../js/net.js'),'utf8'),c);
 function click(cls,svc){callbacks.click({target:{closest:()=>({classList:{contains:x=>x===cls},getAttribute:()=>svc})}});}
 return {App,el,click,events,joined};
}
const d=run('direct');d.App.Net.room(d.el,'ludo','Ludo','Play',{});d.click('rm-host');assert.doesNotMatch(d.el.innerHTML,/game code|net-codein/);d.click('rm-cancel');d.click('rm-join');
assert.equal(d.events.at(-1),'ludo-room');assert.doesNotMatch(d.el.innerHTML,/net-codein/);
d.App.Net.roomEvent({e:'found',name:'Dad~ludo-room~host0001'});assert.match(d.el.innerHTML,/Join Dad/);d.click('rm-pick','Dad~ludo-room~host0001');assert.equal(d.joined.at(-1),'Dad~ludo-room~host0001');assert.match(d.el.innerHTML,/Joining game/);assert.doesNotMatch(d.el.innerHTML,/Join Dad/);d.click('rm-pick','Dad~ludo-room~host0001');assert.equal(d.joined.length,1);d.App.Net.roomEvent({e:'progress',msg:'Connecting through the private family internet relay…'});assert.match(d.el.innerHTML,/private family internet relay/);d.App.Net.roomEvent({e:'joinfail',why:'relay'});assert.match(d.el.innerHTML,/Could not connect to the family relay/);
d.App.Net.leaveRoom();
d.App.Net.lobby(d.el,'seabattle','Sea Battle','Play',{});d.click('net-go');assert.doesNotMatch(d.el.innerHTML,/net-codein/);assert.equal(d.events.at(-1),'seabattle');
const f=run('family-online');f.App.Net.room(f.el,'ludo','Ludo','Play',{});
assert.match(f.el.innerHTML,/data-m="family-online"/);assert.match(f.el.innerHTML,/Play with your family from anywhere/);
f.click('rm-host');assert.doesNotMatch(f.el.innerHTML,/net-bigcode|net-codein/);
f.click('rm-cancel');f.click('rm-join');assert.doesNotMatch(f.el.innerHTML,/net-codein/);
f.App.Net.roomEvent({e:'found',name:'Dad~ludo-room~host0001'});assert.match(f.el.innerHTML,/Join Dad/);
f.click('rm-pick','Dad~ludo-room~host0001');assert.match(f.el.innerHTML,/Connecting online/);
f.App.Net.leaveRoom();f.App.Net.lobby(f.el,'seabattle','Sea Battle','Play',{});f.click('net-go');assert.doesNotMatch(f.el.innerHTML,/net-codein/);
const o=run('online');o.App.Net.room(o.el,'ludo','Ludo','Play',{});o.click('rm-host');o.App.Net.roomEvent({e:'hosting',ip:'0ABCDE'});assert.match(o.el.innerHTML,/0ABCDE/);assert.match(o.el.innerHTML,/ABC234/);console.log('Lobby UI: code-free Wi-Fi and Online host/join and pair discovery; saved online code and legacy compatibility passed.');
