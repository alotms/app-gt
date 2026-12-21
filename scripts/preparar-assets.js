const fs=require('fs'),path=require('path');
fs.mkdirSync('assets',{recursive:true});
for(const f of fs.readdirSync('assets_b64')){
  if(f.endsWith('.b64')) fs.writeFileSync(path.join('assets',f.slice(0,-4)),Buffer.from(fs.readFileSync(path.join('assets_b64',f),'utf8'),'base64'));
}
