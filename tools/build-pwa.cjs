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
const hash=crypto.createHash('sha256');
for(const f of files){hash.update(f+'\0');hash.update(fs.readFileSync(path.join(root,f)));}
const template=fs.readFileSync(path.join(__dirname,'sw-template.js'),'utf8');
hash.update(template);
const version=hash.digest('hex').slice(0,20);
const encoded=files.map(f=>f.split('/').map(encodeURIComponent).join('/'));
fs.writeFileSync(path.join(root,'sw.js'),template.replace('__PWA_VERSION__',version).replace('__PWA_PATHS__',JSON.stringify(encoded)));
console.log('Offline build: '+files.length+' files, version '+version);
