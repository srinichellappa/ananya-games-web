/* One-time private family pairing. Invite secret stays in local storage and the
   URL fragment; Firebase sees only a hashed namespace and encrypted listings. */
(function(){
  'use strict';
  if(window.AndroidNet || !window.crypto || !crypto.subtle || !window.RTCPeerConnection)return;
  var S=App.Store, KEY='wifi.family', valid=s=>typeof s==='string'&&/^[a-f0-9]{64}$/.test(s);
  var hex=b=>Array.from(new Uint8Array(b),x=>x.toString(16).padStart(2,'0')).join('');
  var bytes=s=>Uint8Array.from(s.match(/../g)||[],x=>parseInt(x,16));
  var enc=new TextEncoder(), dec=new TextDecoder();
  function secret(){var s=S.get(KEY,'');return valid(s)?s:'';}
  function save(s){if(!valid(s))return false;S.set(KEY,s);return true;}
  function invite(s){return new URL('./',window.location.href).href.split('#')[0]+'#family='+s;}
  async function context(){
    var s=secret();if(!s)throw Error('Set up Family Wi-Fi first');
    var raw=bytes(s), hash=hex(await crypto.subtle.digest('SHA-256',raw));
    var key=await crypto.subtle.importKey('raw',raw,'AES-GCM',false,['encrypt','decrypt']);
    var path='!'+hash.slice(0,5)+'/families/'+hash+'/hosts';
    return {hash,path,
      seal:async(value,aad)=>{var iv=crypto.getRandomValues(new Uint8Array(12));return {iv:hex(iv),data:hex(await crypto.subtle.encrypt({name:'AES-GCM',iv,additionalData:enc.encode(aad)},key,enc.encode(JSON.stringify(value))))};},
      open:async(value,aad)=>{if(!value||typeof value.iv!=='string'||typeof value.data!=='string'||!/^[a-f0-9]{24}$/.test(value.iv)||!(/^(?:[a-f0-9]{2})+$/.test(value.data))||value.data.length>150000)throw Error('Invalid message');return JSON.parse(dec.decode(await crypto.subtle.decrypt({name:'AES-GCM',iv:bytes(value.iv),additionalData:enc.encode(aad)},key,bytes(value.data))));}
    };
  }
  function parse(value){try{var u=new URL(String(value).trim(),window.location.href);if(u.origin!==window.location.origin)return '';var s=new URLSearchParams(u.hash.slice(1)).get('family');return valid(s)?s:'';}catch(_){return '';}}
  function manage(done){
    var s=secret(), body=App.modal('<h2>Family Wi-Fi</h2>'+(s?
      '<p>This device is paired. Share the private invitation with your family once; then simply choose a game and join.</p><div class="btn-row"><button class="btn" id="ag-family-share">Share invite</button><button class="btn alt" id="ag-family-copy">Copy link</button></div><p id="ag-family-note" role="status"></p><label class="ag-name-label">Invitation link<input class="net-name ag-name" id="ag-family-link" readonly></label><details><summary>Switch or leave family</summary><button class="btn alt" id="ag-family-leave">Leave family</button></details>':
      '<p>Pair your devices once using a private link. No game codes will be needed afterwards.</p><div class="btn-row"><button class="btn" id="ag-family-create">Create family</button></div><label class="ag-name-label">Already have an invitation? Paste the link<input class="net-name ag-name" id="ag-family-paste" placeholder="Family invitation link" autocomplete="off"></label><button class="btn alt" id="ag-family-join">Join family</button><p id="ag-family-note" role="status"></p>'),done);
    var q=x=>body.querySelector(x), note=q('#ag-family-note');
    if(s){
      var link=invite(s);q('#ag-family-link').value=link;
      q('#ag-family-copy').onclick=async()=>{try{await navigator.clipboard.writeText(link);note.textContent='Invitation copied.';}catch(_){q('#ag-family-link').select();note.textContent='Select and copy the invitation link.';}};
      q('#ag-family-share').onclick=async()=>{try{if(navigator.share)await navigator.share({title:'Ananya Games family',url:link});else await q('#ag-family-copy').onclick();}catch(_){}};
      q('#ag-family-leave').onclick=()=>{if(window.confirm('Leave this family on this device? You can join again using an invitation.')){S.set(KEY,'');App.closeModal();}};
    }else{
      q('#ag-family-create').onclick=()=>{save(hex(crypto.getRandomValues(new Uint8Array(32))));App.closeModal();manage(done);};
      q('#ag-family-join').onclick=()=>{var value=parse(q('#ag-family-paste').value);if(!save(value)){note.textContent='Paste a valid Ananya Games invitation link.';return;}App.closeModal();};
    }
  }
  if(window.location&&window.location.hash){
    var incoming=parse(window.location.href);
    if(incoming){
      if(!secret()||secret()===incoming||window.confirm('Switch this device to the invited Ananya Games family?'))save(incoming);
      history.replaceState(null,'',window.location.pathname+window.location.search);
    }
  }
  App.FamilyWifi={ready:()=>!!secret(),context,manage};
})();
