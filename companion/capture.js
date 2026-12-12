(async()=>{
  // No cookies, session tokens, private APIs, or automated follow/unfollow actions.
  let response;
  try{response=await chrome.runtime.sendMessage({action:'job'})}catch{return}
  if(!response?.ok)return;
  const job=response.job,names=new Set();let running=false,timer=null,idle=0,turns=0,lastCount=-1;
  const host=document.createElement('div');host.style.cssText='position:fixed;right:16px;bottom:16px;z-index:2147483647;width:min(380px,calc(100vw - 32px));';
  const root=host.attachShadow({mode:'closed'});
  root.innerHTML='<style>:host{font:14px/1.5 system-ui;color:#eef2ff}section{background:#142033;border:1px solid #6c6ba8;border-radius:16px;padding:20px;box-shadow:0 10px 60px #0008}h2{font-size:18px;margin:0 0 8px}p{margin:10px 0}button{font:inherit;background:#b4a2ff;color:#141827;border:0;border-radius:8px;padding:9px 12px;margin:4px 6px 4px 0;cursor:pointer}button:disabled{opacity:.5}label{display:block;margin:14px 0}small{color:#b9c6de}.count{font-size:24px;font-weight:bold}</style><section><h2>Following, sorted</h2><p id="target"></p><p id="status">Sign in on Instagram if needed, then open the requested list. This companion reads only the displayed list.</p><p class="count" id="count">0 accounts collected</p><button id="start">Read & scroll list</button><button id="pause">Pause</button><label><input type="checkbox" id="complete"> I checked the count and loaded the entire list.</label><button id="send" disabled>Send list to review app</button><p><small>Reading stops when new rows stop loading, after 10 minutes, or if Instagram shows a restriction. It does not prove the list is complete. Compare the count with Instagram before sending.</small></p><button id="close">Hide panel</button></section>';
  const el=id=>root.getElementById(id);el('target').textContent='@'+job.owner+' · '+job.list;
  document.documentElement.append(host);
  function stop(text){running=false;clearTimeout(timer);el('start').disabled=false;if(text)el('status').textContent=text}
  function dialog(){return [...document.querySelectorAll('[role="dialog"]')].find(d=>d.getBoundingClientRect().height>0)}
  function collect(){
    const d=dialog();if(!d)return null;
    const text=d.innerText||'';
    if(FollowingCapture.isBlocked(document.body.innerText||'')){stop('Instagram displayed a restriction or verification step. Capture stopped. Complete any required step yourself; no retry is running.');return null}
    for(const a of d.querySelectorAll('a[href]')){
      if(!a.getBoundingClientRect().height)continue;
      const n=FollowingCapture.accountFromLink(a.getAttribute('href'),a.innerText);
      if(n)names.add(n);
    }
    el('count').textContent=names.size+' accounts collected';return d;
  }
  function scrollContainer(d){const choices=[d,...d.querySelectorAll('div')].filter(n=>n.clientHeight>100&&n.scrollHeight>n.clientHeight+40);return choices.sort((a,b)=>(b.scrollHeight-b.clientHeight)-(a.scrollHeight-a.clientHeight))[0]}
  function tick(){
    if(!running)return;
    const d=collect();if(!running)return;if(!d){stop('Open the '+job.list+' list for @'+job.owner+', then start again.');return}
    const scroller=scrollContainer(d);if(!scroller){stop('No scrollable list found. Scroll manually in Instagram and check the count.');return}
    idle=names.size===lastCount?idle+1:0;lastCount=names.size;turns++;
    if(idle>=8||turns>=500){stop('Reading paused. Verify the account count and list end before sending. You can continue manually if needed.');return}
    scroller.scrollBy({top:Math.max(200,scroller.clientHeight*.8),behavior:'smooth'});timer=setTimeout(tick,1200);
  }
  el('start').onclick=()=>{
    if(!location.pathname.toLowerCase().startsWith('/'+job.owner+'/')){el('status').textContent='Open the profile @'+job.owner+' for this capture. Do not capture another account’s list.';return}
    if(!dialog()){
      const link=document.querySelector('a[href="/'+job.owner+'/'+job.list+'/"]');if(link)link.click();
      el('status').textContent='Open '+job.list+' for @'+job.owner+', then press Read & scroll list again.';return;
    }
    idle=0;turns=0;lastCount=-1;running=true;el('complete').checked=false;el('send').disabled=true;el('start').disabled=true;el('status').textContent='Reading the displayed list. Keep this tab open. You can pause at any time.';tick();
  };
  el('pause').onclick=()=>stop('Paused. You can scroll the list yourself, or resume reading.');
  const observer=new MutationObserver(()=>{if(dialog())collect()});observer.observe(document.body,{subtree:true,childList:true});
  el('complete').onchange=()=>{collect();el('send').disabled=!el('complete').checked||!names.size};
  el('send').onclick=async()=>{
    stop();el('send').disabled=true;
    try{const r=await chrome.runtime.sendMessage({action:'finish',names:[...names],complete:el('complete').checked});if(!r.ok)throw Error(r.error);el('status').textContent='Sent '+r.count+' accounts. Return to Following, sorted to review the loaded list.'}
    catch(e){el('status').textContent=e.message;el('send').disabled=false}
  };
  el('close').onclick=()=>{stop();observer.disconnect();host.remove()};
})();
