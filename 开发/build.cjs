const fs=require('node:fs'), path=require('node:path');
process.chdir(__dirname);
let html=fs.readFileSync('index.html','utf8');
for(const [id,f] of Object.entries({PNG:'桌面端/Temple.png',STYLE:'style.css',ENGINE:'planner.js',ICONS:'glyphs.js',HOTKEY:'hotkey.js',APP:'app.js',REFS:'features.json',VISION:'vision.js',READER:'reader.js',READCSS:'reader.css',MEDALS:'medals.js',MEDALREFS:'medal-features.json',MEDALCSS:'medals.css'})){
  const src=fs.readFileSync(f,id==='PNG'?'base64':'utf8');
  if(f.endsWith('.js'))new Function(src);
  const parts=({ENGINE:['queen.js','hydra.js','chains.js','guide-data.js',f],APP:['chain-ui.js',f,'actions.js','guide.js'],MEDALCSS:[f,'guide.css']})[id]||[f];
  const content=parts.map(k=>k===f?src:fs.readFileSync(k,'utf8')).join('\n');
  if(f.endsWith('.js'))new Function(content);
  html=html.replaceAll('%'+id+'%',()=>content);
}
fs.writeFileSync(path.join('..','瓦尔神庙助手.html'),html);
