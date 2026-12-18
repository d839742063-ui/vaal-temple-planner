'use strict';
// Pure JS, input is the local RGBA buffer. Normalized patches exclude the tier badge.
// Positions are in image pixels, not screen or CSS coordinates.
const TempleVision=(()=>{
const sides=[[1,-1],[1,1],[-1,1],[-1,-1]];
const mean=v=>v.reduce((a,b)=>a+b,0)/v.length;
const order=a=>a.sort((x,y)=>x-y);
const median=a=>order(a)[a.length>>1];
const pts=[];
for(let r=0;r<16;r++)for(let c=0;c<16;c++){
 const u=(c-7.5)/16,v=(r-7.5)/16;
 if(Math.abs(u)+Math.abs(v)<.646&&(u<.14||v<.14))pts.push([u,v]);
}
function image(data,w,h){
 const gray=new Uint8Array(w*h);
 for(let i=0;i<w*h;i++)gray[i]=(data[4*i]*5+data[4*i+1]*4+data[4*i+2])/10;
 const at=(x,y)=>{x=Math.round(x);y=Math.round(y);return x>=0&&x<w&&y>=0&&y<h?gray[y*w+x]:0;};
 const interp=(x,y)=>{
  if(x<0||x>=w-1||y<0||y>=h-1)return 0;
  const a=x|0,b=y|0,t=x-a,u=y-b,j=a+b*w;
  return (1-u)*((1-t)*gray[j]+t*gray[j+1])+u*((1-t)*gray[j+w]+t*gray[j+w+1]);
 };
 function patch(x,y,z){
   const arr=new Float32Array(pts.length);let m=0,e=0;
   const r=z*.014;
   for(let j=0;j<arr.length;j++){
     const a=x+pts[j][0]*z,b=y+pts[j][1]*z;
     const val=(interp(a-r,b)+interp(a+r,b)+interp(a,b+r)+interp(a,b-r))*.25;
     arr[j]=val;m+=val;e+=val*val;
   }
   m/=arr.length;
   const norm=Math.sqrt(Math.max(0,e-m*m*arr.length));
   for(let j=0;j<arr.length;j++)arr[j]=(arr[j]-m)/(norm||1);
   return {arr,m,sd:norm/Math.sqrt(arr.length)};
 }
 return {w,h,data,at,interp,patch};
}
function bestIcon(im,x,y,d,refs,extra=false,wide=1){
 let scores={},best=-1,kind='',pos;
 const step=d*.036;
 for(const scale of (extra?[.67,.72,.77,.82,.87]:[.72,.77,.82])){
  for(let i=-wide;i<=wide;i++)for(let j=-wide;j<=wide;j++){
   const a=x+i*step,b=y+j*step;
   const {arr}=im.patch(a,b,d*scale);
   for(const [k,ref] of refs){
    let dot=0;
    for(let n=0;n<arr.length;n++)dot+=arr[n]*ref[n];
    if(dot>(scores[k]||0))scores[k]=dot;
    if(dot>best){best=dot;kind=k;pos=[a,b,scale];}
   }
  }
 }
 delete scores[kind];const alt=Object.entries(scores).sort((a,b)=>b[1]-a[1]);
 return {kind,best,other:alt[0]?.[0],margin:best-(alt[0]?.[1]||0),pos};
}
function wall(im,x,y,dx,dy,sx,sy,r,span=.085){
 const vals=[];
 for(let j=-3;j<=3;j++){
  const t=j*span/3;
  vals.push(im.interp(x+sx*dx*(r*.5+t),y+sy*dy*(r*.5-t)));
 }
 return median(vals);
}
function read(im,x,y,dx,dy,refs,hand=false){
 const {m,sd}=im.patch(x,y,dx*.62);
 let icon={kind:'',best:0,margin:0};
 if(sd>6||hand)icon=bestIcon(im,x,y,dx,refs,hand);
 if(icon.best>.38&&(icon.best<.79||icon.margin<.06))icon=bestIcon(im,x,y,dx,refs,true,2);
 let mask=0,edges=[],frame=[],tails=[];
 for(const [d,[sx,sy]] of sides.entries()){
   let peak=0,ring=0,tail=[];
   for(let j=15;j<=44;j++){
    let a=wall(im,x,y,dx,dy,sx,sy,j*.02);
    if(j<=26)peak=Math.max(peak,a);
    if(j>=28&&j<=34)tail.push(a);
    if(j>=35)ring=Math.max(ring,a);
   }
   const bg=median(tail),diff=peak-bg;
   edges.push(diff);frame.push(ring);tails.push(bg);
   if(diff<Math.max(16,bg*.7))mask|=1<<d;
 }
 const valid=[3,5,6,7,9,10,11,12,13,14,15].includes(mask);
 const info={x,y,dx,dy,icon,edges,frame,tails,sd,m,mask};
 const choice=(k,review=false)=>({...info,k,review});
 if(hand&&icon.best<.83){
  let red=0;
  for(let j=-9;j<=9;j++)for(let i=-1;i<=1;i++){
   const p=(Math.round(y+dy*j*.048)*im.w+Math.round(x+dx*i*.035))*4;
   if(im.data[p]>62&&im.data[p]>2.5*(im.data[p+1]+1)&&im.data[p]>2.3*(im.data[p+2]+1))red++;
  }
  if(red>=16)return choice('action');
 }
 if(icon.best>.53&&sd>7)return choice(icon.kind,icon.best<.64||icon.margin<.045);
 if(hand){
  let red=0;
  for(let j=-9;j<=9;j++){const p=(Math.round(y+dy*j*.05)*im.w+Math.round(x))*4;
   if(im.data[p]>70&&im.data[p]>2.4*(im.data[p+1]+1))red++;
  }
  if(red>=5)return choice('action');
  if(valid&&median(frame.slice())<64&&icon.best<.5)return choice('R'+mask,edges.some((a,i)=>Math.abs(a-Math.max(16,tails[i]*.7))<5)||icon.best>.4);
  if(icon.best>.39)return choice(icon.kind,true);
  return choice('',true);
 }
 if(icon.best>.425&&sd>10)return choice('',true);
 if(m<19&&sd<7)return choice('');
 if(valid&&m>=18&&m<72&&sd<24&&median(frame.slice())<75)return choice('R'+mask,icon.best>.38||sd>21);
 return choice('',true);
}
const atCell=(g,i)=>[g.x+(i%9-Math.floor(i/9))*g.dx,g.y+(i%9+Math.floor(i/9)-8)*g.dy];
function typical(im){
 const h=im.h;
 return {x:im.w*.5-.5,y:h*.482-.5,dx:.04808*h,dy:.04120*h,hx:.262*h-.5,hy:.4845*h-.5,gap:.1*h};
}
function cards(im,g,count){
 const {hx,hy,gap,dx,dy}=g;
 return Array.from({length:count},(_,j)=>[hx,hy+gap*(j-(count-1)/2)]);
}
// The external queen is always 5 steps up-right of the centre. Match across
// scales before measuring the board lattice, including on cropped images.
function findAnchor(im,refs,g){
 const ref=refs.find(([t])=>t==='queen')[1];
 const {dx,dy}=g,qx=g.x+5*dx,qy=g.y-5*dy;
 let best={match:0,x:qx,y:qy,z:dx};
 function at(x,y,z){
  const {arr,sd}=im.patch(x,y,z*.77);
  if(sd<9)return;
  let dot=0;for(let i=0;i<arr.length;i++)dot+=arr[i]*ref[i];
  if(dot>best.match)best={match:dot,x,y,z};
 }
 const radius=dx*.24;
 for(let x=qx-radius;x<=qx+radius;x+=dx*.04)for(let y=qy-radius;y<=qy+radius;y+=dy*.04)at(x,y,dx);
 if(best.match<.70){
   for(const z of [.88,1,1.12,1.23]){
    const step=dx*.08*z;
    for(let x=Math.max(im.w*.4,qx-im.h*.29);x<Math.min(im.w-dx,qx+im.h*.32);x+=step)
     for(let y=im.h*.115;y<im.h*.44;y+=step)at(x,y,dx*z);
   }
 }
 const loc=best;
 for(let i=-4;i<=4;i++)for(let j=-4;j<=4;j++)for(let t=-5;t<=5;t++)at(loc.x+i*.014*dx,loc.y+j*.014*dy,loc.z+t*.02*dx);
 return best;
}
function fitGrid(im,q,g){
 // Locate the dark grout flanked by the brighter inner edges of tiles.
 // Tally seam response over both axes. One covered corner cannot dominate.
 let best=-Infinity,scale=1;
 const search=Math.abs(q.x-g.x-5*g.dx)+Math.abs(q.y-g.y+5*g.dy)<.35*g.dx&&q.match>.6?.04:.27;
 for(let k=-Math.round(search*400);k<=Math.round(search*400);k++){
   const z=1+k/400,dx=g.dx*z,dy=g.dy*z;
   let score=0;
   for(let r=1;r<19;r+=2)for(let j=-7;j<=7;j+=2)for(const off of [-.24,.24]){
    const cx=q.x+dx*(j+off-r)/2,cy=q.y+dy*(j+off+r)/2;
    if(cx<dx*.5||cy<0||cx>=im.w-dx*.5||cy>=im.h)continue;
    const sample=(a,b)=>Math.min(46,im.interp(cx+a*dx,cy+b*dy));
    score+=sample(-.055,.055)+sample(.055,-.055)-2*sample(0,0);
   }
   const adjusted=score-180*Math.abs(k)/40;
   if(adjusted>best){best=adjusted;scale=z;}
 }
 const dx=g.dx*scale,dy=g.dy*scale;
 return {...g,x:q.x-5*dx,y:q.y+5*dy,dx,dy,quality:Math.round(best/160),anchor:q.match};
}
// Measure outer diamonds, independent of whether the cards show rooms or paths.
function findHand(im,g){
 const {dx,dy}=g;
 const gap=dx/.4808, mid=g.y+dy*.058;
 const estimate=dx*5.45;
 function rim(x,y){
   const scores=[];
   for(const [a,b] of sides){
    let quality=0;
    for(const r of [.523,.543,.563]){
     let t=0;
     for(const u of [-.28,-.14,0,.14,.28]){
       const sample=d=>im.interp(x+a*(d+u)*dx,y+b*(d-u)*dy);
       t+=Math.min(156,sample(r))-.6*sample(r-.068)-.4*sample(r+.085);
     }
     quality=Math.max(quality,t/5);
    }
    scores.push(quality);
   }
   return mean(scores)*.5+median(scores)*.3+Math.min(...scores)*.2;
 }
 let top={score:0,hx:estimate,hy:mid,n:0,gap};
 function test(x,y){
  const strengths=[];
  for(let j=-8;j<=8;j++)strengths.push(rim(x,y+j*.5*gap));
  for(let n=1;n<=9;n++){
   let value=0,bad=0;
   for(let i=0;i<n;i++){
    const a=strengths[9-n+i*2];
    value+=Math.min(90,a)-22;if(a<12)bad++;
   }
   if(!bad&&value>top.score)top={hx:x,hy:y,n,gap,score:value};
  }
 }
 for(let j=-5;j<=5;j++)for(let i=-8;i<=8;i++)test(estimate+i*.04*dx,mid+j*.032*dy);
 if(top.n===0||top.score<18){
  const end=g.x-9.7*dx;
  for(let x=dx;x<end;x+=dx*.065)for(let j=-3;j<=3;j++)test(x,mid+j*.04*dy);
 }
 if(top.n){
   const {hx,hy}=top;
   for(let j=-4;j<=4;j++)for(let i=-4;i<=4;i++)test(hx+i*.011*dx,hy+j*.011*dy);
 }
 return {...top};
}
function locate(im,refs,g=typical(im)){
 const q=findAnchor(im,refs,g);
 let fit=q.match>.56?fitGrid(im,q,g):{...g,anchor:q.match,quality:0};
 if(fit.quality<7)fit={...g,anchor:q.match,quality:0};
 return {...fit,...findHand(im,fit)};
}
function tier(im,c){
 if(!c.k||c.k.startsWith('R')||['arch','key','prize'].includes(c.k)||!c.icon.pos)return 1;
 const [x,y]=c.icon.pos;
 function stripes(d){
  let sum=0;
  for(let j=11;j<=17;j++)sum+=im.interp(x+c.dx*d,y+c.dx*j*.02);
  return sum/7;
 }
 let best=0,third=0;
 for(let o=-5;o<=5;o++){
  const a=.205+o*.009;
  const v=Math.min(stripes(a),stripes(a+.101))-stripes(a+.051);
  if(v>best){best=v;third=stripes(a+.202)-stripes(a+.153);}
 }
 return best>40?(third>46?3:2):1;
}
// The right-hand medallion tray uses square slots. The bottom pedestal and
// upper silhouette distinguish medallions from ordinary diamond-shaped cards.
function medalPatch(im,x,y,size){
 const side=18,vec=new Float32Array(side*side);let m=0,sq=0;
 const scale=size/side,r=scale*.24;
 for(let j=0,k=0;j<side;j++)for(let i=0;i<side;i++,k++){
  const a=x+(i-8.5)*scale,b=y+(j-8.5)*scale;
  const v=.25*(im.interp(a-r,b-r)+im.interp(a+r,b-r)+im.interp(a-r,b+r)+im.interp(a+r,b+r));
  m+=v;sq+=v*v;vec[k]=v;
 }
 m/=vec.length;
 const norm=Math.sqrt(Math.max(0,sq-m*m*vec.length));
 for(let j=0;j<vec.length;j++)vec[j]=(vec[j]-m)/(norm||1);
 return vec;
}
function medalSlot(im,templates,centres,x,y,unit){
 if(x-unit*.39<0||x+unit*.39>=im.w||y-unit*.39<0||y+unit*.39>=im.h)return null;
 const {m,sd}=im.patch(x,y,unit*.67);
 if(m<14||sd<7)return null;
 const scores=new Map();
 function test(cx,cy,size){
  const patch=medalPatch(im,cx,cy,size);
  for(const [id,ref] of templates){
   let score=0;
   for(let i=0;i<patch.length;i++)score+=patch[i]*ref[i];
   if(score>(scores.get(id)?.score??-1))scores.set(id,{id,score,x:cx,y:cy,size});
  }
 }
 // Search within a few pixels of the anchored tray, then refine the best fit.
 // This absorbs window borders, capture scaling and differences in UI rounding.
 for(let i=-2;i<=2;i++)for(let j=-3;j<=3;j++)test(x+unit*i*.036,y+unit*j*.036,unit*.87);
 const coarse=[...scores.values()].sort((a,b)=>b.score-a.score)[0];
 if(!coarse||coarse.score<.48)return null;
 for(let i=-1;i<=1;i++)for(let j=-1;j<=1;j++)for(const t of [.84,.87,.90])
  test(coarse.x+i*unit*.016,coarse.y+j*unit*.016,unit*t);
 const [best,alt]=[...scores.values()].sort((a,b)=>b.score-a.score);
 if(best.score<.574)return null;
 let {id,x:cx,y:cy,size,score}=best;
 let review=score<.73,room='';
 if(['juatalotli','quipolatl','uromoti'].includes(id)){
  // The lock, tier arrow and bonus room all use a nearly identical frame.
  // Classify their inset symbols independently, including the room itself.
  const inner=bestIcon(im,cx,cy-unit*.09,unit*.4808,centres,true,2);
  const name=inner.kind;
  const isGlyph=name.startsWith('@');
  const isRoom=name&&!['queen','arch','key','prize','asc','legion'].includes(name);
  if(inner.best<.56||!(isGlyph||isRoom)){
   id='';review=true;
  }else{
   id=isGlyph?name.slice(1):'uromoti';
   if(!isGlyph)room=name;
   review=score<.68||inner.best<.70||inner.margin<.05;
   score=Math.min(score,inner.best);
  }
 }else if(score-(alt?.score||0)<.065||score<.75){
  id='';review=true;
 }
 if(!id)score=0;
 return {id,room,review,conf:Math.min(1,Math.max(0,score)),x:cx,y:cy,size};
}
function medals(im,medalRefs,g=typical(im),refs=[]){
 if(!medalRefs?.length||!(g.dx>0))return [];
 const unit=g.dx/.4808;
 // One and two rows are centred vertically. With 4–6 medallions a second
 // column appears on the left. Retain every occupied slot, including repeats.
 const centres=refs.concat(medalRefs.filter(t=>t[2]).map(([id,,vec])=>['@'+id,vec]));
 const colX=im.w-.555*unit,mid=g.y+1.35*unit;
 const rows=(col,offsets)=>offsets.map((off,row)=>{
  const x=colX-(1-col)*unit;
  if(x<g.x+g.dx*9)return null;
  const slot=medalSlot(im,medalRefs,centres,x,mid+off*unit,unit);
  return slot?{...slot,slot:row*2+col}:null;
 }).filter(Boolean);
 const a=rows(1,[-1,0,1]),b=rows(1,[-.5,.5]);
 const weight=group=>group.reduce((sum,s)=>sum+Math.max(.25,s.conf*s.conf),0);
 if(weight(b)>weight(a))return b;
 const full=a.concat(rows(0,[-1,0,1])).sort((u,v)=>u.slot-v.slot);
 if(full.length===1&&full[0].slot===3)full[0].slot=1;
 return full;
}
function scan(im,refs,g,n=g.n||0,medalRefs){
 const known=refs.filter(([k])=>k!=='queen');
 const board=Array.from({length:81},(_,i)=>read(im,...atCell(g,i),g.dx,g.dy,known));
 const hand=cards(im,g,n).map(p=>read(im,...p,g.dx,g.dy,known,true));
 for(const c of board)c.lv=tier(im,c);
 const base=board[76],lit=base.m;
 // A translucent ghost under the cursor may resemble a second, unbuilt road.
 for(const c of board)if(c.k.startsWith('R')&&c.m<lit*.76&&Math.max(...c.edges)>18)c.review=true;
 if(lit>46&&lit<110&&base.sd<30){
  for(const c of board){
   if(c.k==='R15'&&c.m<lit*.71&&c.sd<lit*.12){c.k='';c.review=false;}
   if(!c.k&&c.icon.best<.36&&c.m>lit*.8&&c.m<lit*1.6&&[3,5,6,7,9,10,11,12,13,14,15].includes(c.mask)){c.k='R'+c.mask;c.review=false;}
  }
 }
 const misses=board.filter(c=>c.review).length;
 const boardOK=(g.manual||g.quality>=7&&g.anchor>.59)&&misses<19&&base.k.startsWith('R');
 const handOK=hand.length>0&&(g.handManual||g.score>=14*g.n)&&hand.some(c=>!c.review);
 return {board,hand,g,boardOK,handOK,medals:medals(im,medalRefs,g,refs)};
}
return {image,pts,atCell,cards,read,scan,typical,bestIcon,wall,locate,findHand,medalPatch,medals};
})();
if(typeof module!=='undefined')module.exports=TempleVision;
if(typeof document==='undefined'&&typeof self!=='undefined'){
 self.onmessage=({data:{pixels,w,h,refs,g,medalRefs}})=>{
  try{
   const im=TempleVision.image(pixels,w,h);
   if(g?.manual&&!g.handManual)Object.assign(g,TempleVision.findHand(im,g));
   self.postMessage(TempleVision.scan(im,refs,g||TempleVision.locate(im,refs),undefined,medalRefs));
  }catch(err){self.postMessage({error:String(err)});}
 };
}
