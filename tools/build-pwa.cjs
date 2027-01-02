const fs=require('node:fs'), path=require('node:path'), crypto=require('node:crypto');
const root=path.resolve(__dirname,'..');
const files=['index.html','friend-games.html','manifest.webmanifest'];
function walk(dir){
  for(const item of fs.readdirSync(path.join(root,dir),{withFileTypes:true})){
    const relative=dir+'/'+item.name;
    if(item.isDirectory()) walk(relative);
    else if(item.isFile()) files.push(relative);
  }
}
for(const dir of ['css','js','fonts','img','icons'])walk(dir);
files.sort();
const versionTag=/<meta name="ananya-version" content="[^"]*">/;
const placeholder='<meta name="ananya-version" content="__PWA_RELEASE__">';
const indexPath=path.join(root,'index.html');
const source=fs.readFileSync(indexPath,'utf8').replace(versionTag,placeholder);
if(!source.includes(placeholder))throw Error('App version tag missing');
const run=String(process.env.GITHUB_RUN_NUMBER||'dev');
if(!/^(?:[0-9]+|dev)$/.test(run))throw Error('Invalid build number');
const hash=crypto.createHash('sha256');
for(const f of files){hash.update(f+'\0');hash.update(f==='index.html'?source:fs.readFileSync(path.join(root,f)));}
hash.update(run);
const template=fs.readFileSync(path.join(__dirname,'sw-template.js'),'utf8');
hash.update(template);
const version=hash.digest('hex').slice(0,20);
const release='v'+run+' · '+version.slice(0,8);
fs.writeFileSync(indexPath,source.replace(placeholder,'<meta name="ananya-version" content="'+release+'">'));
const assets=Object.fromEntries(files.map(f=>[f.split('/').map(encodeURIComponent).join('/'),crypto.createHash('sha256').update(fs.readFileSync(path.join(root,f))).digest('hex')]));
fs.writeFileSync(path.join(root,'sw.js'),template.replace('__PWA_VERSION__',version).replace('__PWA_ASSETS__',JSON.stringify(assets))); 
console.log('Offline build: '+files.length+' files, version '+release);
