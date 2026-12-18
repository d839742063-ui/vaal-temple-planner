const fs=require('node:fs'), path=require('node:path');
process.chdir(__dirname);
let html=fs.readFileSync('index.html','utf8');
for(const [id,f] of Object.entries({PNG:'桌面端/Temple.png',STYLE:'style.css',ENGINE:'planner.js',ICONS:'glyphs.js',HOTKEY:'hotkey.js',APP:'app.js',REFS:'features.json',VISION:'vision.js',READER:'reader.js',READCSS:'reader.css',MEDALS:'medals.js',MEDALREFS:'medal-features.json',MEDALCSS:'medals.css'})){
  const src=fs.readFileSync(f,id==='PNG'?'base64':'utf8');
  if(f.endsWith('.js'))new Function(src);
  html=html.replaceAll('%'+id+'%',()=>id==='APP'?src+'\n'+fs.readFileSync('actions.js','utf8'):src);
}
fs.writeFileSync(path.join('..','瓦尔神庙助手.html'),html);
