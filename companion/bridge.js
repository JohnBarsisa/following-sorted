const MARK='FOLLOWING_COMPANION_V1';
window.addEventListener('message',async e=>{
  if(e.source!==window||e.origin!==location.origin||e.data?.marker!==MARK||e.data.direction!=='to-extension')return;
  const {action,role,id}=e.data;if(!['ping','start','snapshots'].includes(action))return;
  try{const result=await chrome.runtime.sendMessage({action,role});window.postMessage({marker:MARK,direction:'to-app',id,action,result},location.origin)}
  catch(error){window.postMessage({marker:MARK,direction:'to-app',id,action,result:{ok:false,error:error.message}},location.origin)}
});
chrome.runtime.onMessage.addListener(message=>{
  if(message.action==='captured')window.postMessage({marker:MARK,direction:'to-app',action:'captured',result:{ok:true,snapshot:message.snapshot}},location.origin);
});
