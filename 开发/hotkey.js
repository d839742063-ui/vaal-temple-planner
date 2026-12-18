'use strict';
// Loaded in <head> so the desktop host can find its own window immediately.
const desktopCapture=(()=>{
  const match=/^#vt=([1-9]\d{0,4})\.([0-9a-f]{32})$/.exec(location.hash);
  if(location.protocol!=='file:'||location.host||!match||+match[1]>65535){
    document.addEventListener('DOMContentLoaded',()=>{
      const button=document.getElementById('capture');
      if(!button)return;
      button.title='网页版不支持 F9。按 Ctrl + V 粘贴截图，或点击后拖入、选择图片。';
      button.classList.add('webCapture');
      const caption=document.createElement('span');
      caption.innerHTML='粘贴截图<small>网页版不支持 F9</small>';
      button.replaceChildren(button.querySelector('svg'),caption,button.querySelector('kbd'));
    },{once:true});
    return null;
  }
  const [,port,token]=match;
  document.title='瓦尔神庙助手 1.5.0 · 流放之路 2 ['+port+']';
  const base='http://127.0.0.1:'+port+'/'+token+'/';
  const keys=['F2','F3','F4','F5','F6','F7','F8','F9','F10','F11','Insert','Home','End','Pause','ScrollLock','Off'];
  const label=k=>k==='Off'?'关闭':k;
  let key='',busy=false,online=false,offline=false,stream,state='',last='';
  let refreshPanel=null,requesting=false,countUntil=0,delayNote='',delayFailed=false;
  const ready=()=>online&&!!state;
  const caption=()=>offline?'已断开':!ready()||!key?'连接中':label(key)+(busy?' 占用':'');

  function tip(which){
    if(offline)return '截图服务已断开，可用 Ctrl + V 粘贴';
    if(!ready()||!key)return '正在连接截图服务，可用 Ctrl + V 粘贴';
    if(busy)return key+' 已被占用，请点「截图键」改键';
    if(key==='Off')return '截图键已关闭，可用 Ctrl + V 粘贴';
    if(which==='intro')return '在游戏中按 '+key+' 自动识别截图';
    return '保持游戏在前台，按一下 '+key+'，助手会自动截图并识别。';
  }
  function prompt(which){
    return '<span data-shot-tip="'+which+'">'+tip(which)+'</span>';
  }
  function render(){
    const button=$('captureKey');
    $('captureKeyCap').textContent=caption();
    button.title=tip('full')+' 点击查看截图诊断、延时截图或修改截图键。';
    button.setAttribute('aria-label','截图键 '+caption()+'，点击修改或查看截图诊断');
    button.classList.toggle('problem',offline||busy);
    document.querySelectorAll('[data-shot-tip]').forEach(el=>el.textContent=tip(el.dataset.shotTip));
    refreshPanel?.();
  }
  function currentState(){
    if(offline)return '截图服务已断开，请重新打开桌面版。';
    return state||(online?'已连接，等待游戏检测状态…':'正在连接桌面截图服务…');
  }
  function diagnosticText(){
    return [document.title,'截图键　'+caption(),'当前状态　'+currentState(),'最近记录　'+(last||'暂无记录')].join('\n');
  }
  async function delayCapture(){
    if(!ready()||requesting||Date.now()<countUntil)return;
    requesting=true;delayFailed=false;delayNote='请在 5 秒内切回游戏，保持神庙控制台可见。';
    refreshPanel?.();
    try{
      const response=await fetch(base+'delay',{method:'POST',credentials:'omit',
        headers:{'X-Temple-Action':'delay'},signal:AbortSignal.timeout(6000)});
      const msg=(await response.text()).trim();
      if(response.status!==200||msg!=='OK'){
        delayFailed=true;
        delayNote=response.status===409&&msg?msg:'未能安排截图，请稍后重试。';
        return;
      }
      // Only the desktop host captures the game. This timer just updates the button.
      countUntil=Date.now()+5000;
      const tick=()=>{
        if(!countUntil)return;
        if(Date.now()<countUntil)setTimeout(tick,250);
        else {countUntil=0;delayNote='';}
        refreshPanel?.();
      };
      setTimeout(tick,250);
    }catch{
      delayFailed=true;delayNote='无法确认延时截图，请查看最近记录和桌面版连接状态。';
    }finally{requesting=false;refreshPanel?.();}
  }
  function report(text){
    // Native messages are text, including messages received while a dialog is open.
    const dialog=document.querySelector('dialog[open]');
    if(!dialog)return toast(text);
    const notice=dialog.querySelector('#keyNotice');
    if(notice){notice.classList.add('warning');notice.textContent=text;return;}
    let alert=dialog.querySelector('.captureError');
    if(!alert){
      alert=document.createElement('div');alert.className='captureError warning';
      alert.setAttribute('role','alert');dialog.querySelector('.head')?.after(alert);
    }
    alert.textContent=text;
  }
  function configure(){
    modal('设置截图键',
      '<p>在游戏里打开神庙控制台，移开鼠标，按一下截图键即可识别盘面和手牌。仅在游戏位于前台时生效。</p>'+
      '<label class="keyChoice" for="keySelect">截图键<select id="keySelect">'+
      '<option value="" disabled hidden>等待连接…</option>'+
      keys.map(k=>'<option value="'+k+'" '+(k===key?'selected':'')+'>'+label(k)+(k==='F9'?'（默认）':k==='F8'?'（游戏截图）':'')+'</option>').join('')+
      '</select></label><div id="keyNotice" class="minor" role="status"></div>'+
      '<section class="keyDiagnostics" aria-labelledby="keyDiagTitle">'+
      '<div class="keyDiagHeader"><h3 id="keyDiagTitle">截图诊断</h3><button id="copyDiag" type="button">复制诊断</button></div>'+
      '<dl id="keyDetails"><dt>当前状态</dt><dd id="keyState" role="status"></dd>'+
      '<dt>最近记录</dt><dd id="keyLast" role="status"></dd></dl>'+
      '<div class="keyDelay"><button id="delayShot" type="button" disabled>5 秒后截图</button>'+
      '<div id="delayNotice" role="status"></div></div></section>'+
      '<div class="modalBtns">'+btn('close','取消')+'<button id="keySave" class="primary">保存</button></div>');
    const select=$('keySelect'),notice=$('keyNotice'),save=$('keySave');
    const delay=$('delayShot'),note=$('delayNotice'),copy=$('copyDiag');
    let saving=false,changed=false,previous='';
    function hint(){
      const k=select.value;
      const warn=offline||busy&&k===key||k==='F8';
      notice.classList.toggle('warning',warn);
      notice.textContent=offline?'截图服务已断开，请重新启动桌面版。':
        !ready()||!key?'等待服务确认截图键，仍可用 Ctrl + V 粘贴截图。':
        busy&&k===key?k+' 已被占用，请换一个按键。':
        k==='F8'?'F8 也是游戏内置截图键，建议换一个键以免重复截图。':
        k==='Off'?'关闭后仍可在助手粘贴或拖入截图。':'如果和游戏按键冲突，可以随时回来修改。';
    }
    const refresh=()=>{
      if(!select.isConnected)return;
      const active=ready()&&!!key;
      if(!changed&&select.value!==(active?key:''))select.value=active?key:'';
      select.disabled=save.disabled=!active||saving;
      if(previous!==caption()){previous=caption();hint();}
      const current=currentState(),recent=last||'暂无记录。请切到游戏再返回查看。';
      if($('keyState').textContent!==current)$('keyState').textContent=current;
      if($('keyLast').textContent!==recent)$('keyLast').textContent=recent;
      $('keyState').classList.toggle('warning',offline);
      const remaining=Math.max(0,Math.ceil((countUntil-Date.now())/1000));
      delay.disabled=!ready()||requesting||remaining>0;
      const label=requesting?'正在安排…':remaining?'倒计时 '+remaining+' 秒':'5 秒后截图';
      if(delay.textContent!==label)delay.textContent=label;
      note.classList.toggle('warning',delayFailed);
      const message=delayNote||'点击后请在 5 秒内切回游戏。仅截取一次前台游戏窗口，未识别到游戏时不会截图。';
      if(note.textContent!==message)note.textContent=message;
    };
    refreshPanel=refresh;
    $('dialog').addEventListener('close',()=>{if(refreshPanel===refresh)refreshPanel=null;},{once:true});
    select.onchange=()=>{changed=true;hint();};
    delay.onclick=delayCapture;
    copy.onclick=async()=>{
      try{
        await navigator.clipboard.writeText(diagnosticText());
        copy.textContent='已复制';
      }catch{
        if(!copy.isConnected)return;
        const range=document.createRange();range.selectNodeContents($('keyDetails'));
        const selection=window.getSelection();selection.removeAllRanges();selection.addRange(range);
        copy.textContent='请按 Ctrl + C';
      }
      setTimeout(()=>{copy.textContent='复制诊断';},2500);
    };
    refresh();
    save.onclick=async()=>{
      const chosen=select.value;
      if(!keys.includes(chosen)||save.disabled)return;
      saving=true;save.disabled=select.disabled=true;save.textContent='保存中…';
      try{
        const response=await fetch(base+'key/'+chosen,{method:'POST',credentials:'omit',signal:AbortSignal.timeout(6000)});
        const msg=(await response.text()).trim();
        if(response.status!==200||msg!=='OK'){
          if(save.isConnected){
            notice.classList.add('warning');
            notice.textContent=response.status===409&&msg?msg:'保存失败，请重新选择按键。';
          }
          return;
        }
        key=chosen;busy=false;render();
        if(save.isConnected&&$('dialog').open)close();
        toast(key==='Off'?'已关闭截图键':'已保存截图键 '+key);
      }catch{
        notice.classList.add('warning');
        notice.textContent='无法保存，请检查桌面版是否仍在运行。';
      }finally{
        saving=false;save.textContent='保存';refreshPanel?.();
      }
    };
  }
  function png(data){
    if(!data||data.length>Math.ceil(50*1024*1024/3)*4)throw Error();
    let bytes;
    if(typeof Uint8Array.fromBase64==='function')bytes=Uint8Array.fromBase64(data);
    else{
      const binary=atob(data);
      bytes=new Uint8Array(binary.length);
      for(let i=0;i<binary.length;i++)bytes[i]=binary.charCodeAt(i);
    }
    return new Blob([bytes],{type:'image/png'});
  }
  function connect(accept){
    const button=document.createElement('button');
    button.id='captureKey';button.type='button';button.setAttribute('aria-haspopup','dialog');
    button.innerHTML='截图键 <kbd id="captureKeyCap"></kbd>';
    button.onclick=configure;
    $('capture').before(button);
    function listen(){
      key='';busy=online=offline=false;state='';render();
      try{stream=new EventSource(base+'events');}
      catch{offline=true;render();return;}
      stream.onopen=()=>{online=true;offline=false;render();};
      stream.onerror=()=>{online=false;offline=true;state=key='';busy=false;render();};
      stream.onmessage=({data})=>{
        const split=data.indexOf(' ');
        if(split<1)return;
        const type=data.slice(0,split),value=data.slice(split+1);
        if(type==='image'){
          countUntil=0;delayNote='';delayFailed=false;refreshPanel?.();
          try{accept(png(value));}catch{report('截图未能读取，请再截一次。');}
        }else if(type==='error'){
          countUntil=0;delayNote='';delayFailed=false;refreshPanel?.();
          report(value);
        }else if(type==='status'){
          const next=value.trim();
          if(next!==state){state=next;render();}
        }else if(type==='last'){
          last=value;refreshPanel?.();
        }else if((type==='key'||type==='busy')&&keys.includes(value)){
          key=value;busy=type==='busy';render();
          if(busy)report(key+' 已被占用，请点「截图键」改键');
        }
      };
    }
    listen();
    window.addEventListener('pagehide',()=>stream?.close());
    window.addEventListener('pageshow',e=>{if(e.persisted)listen();});
  }
  return {connect,prompt};
})();
