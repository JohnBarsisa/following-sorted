const APP='https://following-sorted-jpiyady.jpiyady.chatgpt.site';
function isApp(value){
  try{const url=new URL(value);return url.origin===APP||(url.origin==='https://johnbarsisa.github.io'&&url.pathname.startsWith('/following-sorted/'))}catch{return false}
}
const ROLES={main:{owner:'jpiyady',list:'following'},followers:{owner:'jpiyady',list:'followers'},finsta:{owner:'digitonka',list:'following'}};
const validName=n=>typeof n==='string'&&/^[a-z0-9._]{1,30}$/.test(n);
function origin(url){try{return new URL(url).origin}catch{return ''}}
chrome.runtime.onMessage.addListener((message,sender,respond)=>{
  (async()=>{
    const source=origin(sender.tab?.url||'');
    if(isApp(sender.tab?.url||'')){
      if(message.action==='ping')return {ok:true,version:chrome.runtime.getManifest().version};
      if(message.action==='snapshots'){const data=await chrome.storage.local.get('snapshots');return {ok:true,snapshots:data.snapshots||{}}}
      if(message.action==='start'&&ROLES[message.role]){
        const info=ROLES[message.role],tab=await chrome.tabs.create({url:'about:blank'});
        await chrome.storage.local.set({['job:'+tab.id]:{role:message.role,...info,appTab:sender.tab.id,createdAt:Date.now()}});
        await chrome.tabs.update(tab.id,{url:'https://www.instagram.com/'+info.owner+'/'+info.list+'/'});
        return {ok:true};
      }
    }
    if(source==='https://www.instagram.com'){
      const stored=await chrome.storage.local.get('job:'+sender.tab.id),job=stored['job:'+sender.tab.id];
      if(!job||Date.now()-job.createdAt>24*60*60*1000)throw Error('Start a new capture from Following, sorted.');
      if(message.action==='job')return {ok:true,job};
      if(message.action==='finish'){
        if(message.complete!==true||!Array.isArray(message.names)||message.names.length>100000||!message.names.every(validName))throw Error('Confirm the entire list is loaded before sending.');
        const snapshot={role:job.role,owner:job.owner,names:[...new Set(message.names)],source:'browser companion',complete:true,date:new Date().toISOString()};
        const data=await chrome.storage.local.get('snapshots'),snapshots=data.snapshots||{};snapshots[job.role]=snapshot;
        await chrome.storage.local.set({snapshots});
        try{await chrome.tabs.sendMessage(job.appTab,{action:'captured',snapshot});await chrome.tabs.update(job.appTab,{active:true})}catch{}
        return {ok:true,count:snapshot.names.length};
      }
    }
    throw Error('This request is not allowed.');
  })().then(respond,e=>respond({ok:false,error:e.message}));return true;
});
