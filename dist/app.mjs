import {DECISIONS,ACCOUNT_TYPES,VISIBILITIES,emptyState,parseAccounts,mergeMain,hint,pageHint,followBack,filterRecords,followed,canUnfollow,restoreState,csv,zipLists,username} from './logic.mjs?v=3';
import {excel,documentFile,plainDocument,listRows} from './office.mjs?v=3';
import {validateCapture} from './capture-data.mjs?v=3';
const $=id=>document.getElementById(id), KEY='following-sorted-jpiyady-v1', PAGE=50;
let state=emptyState(),page=0,busy=false,hasSaved=false;
const node=(tag,cls,text)=>{const n=document.createElement(tag);if(cls)n.className=cls;if(text!==undefined)n.textContent=text;return n};
function notice(text,error=false){$('notice').textContent=text;$('notice').className=error?'error':''}
try{
  const saved=localStorage.getItem(KEY);
  if(saved){state=restoreState(JSON.parse(saved));hasSaved=true}
}catch{notice('Saved data could not be loaded. Restore a downloaded backup if you have one. Download any current work before importing.',true)}
function save(){
  try{localStorage.setItem(KEY,JSON.stringify(state));hasSaved=true}
  catch{notice('Browser storage is unavailable or full. Your work is in memory only: download a backup before leaving.',true)}
}
function download(name,content,type){
  const u=URL.createObjectURL(new Blob([content],{type})),a=node('a');
  a.href=u;a.download=name;document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(u),10000);
}
async function importFiles(files,role){
  if(!files.length||busy)return;
  busy=true;notice('Reading your export…');
  try{
    const kind=role==='followers'?'followers':'following';let results=[];
    for(const f of files){
      if(/\.zip$/i.test(f.name))results.push(...await zipLists(f,kind));
      else{
        if(f.size>20*1024*1024)throw Error('JSON file is too large. Choose only account-list files.');
        results.push(parseAccounts(JSON.parse(await f.text()),kind));
      }
    }
    const names=[...new Set(results.flatMap(r=>r.names))],invalid=results.reduce((s,r)=>s+r.invalid,0),entries=results.reduce((s,r)=>s+r.entries,0);
    if(!names.length&&(role==='main'||invalid))throw Error('No valid accounts found. Your existing workspace has been kept.');
    if(role==='followers'&&invalid)throw Error('This followers export contains '+invalid+' unreadable entries. Your previous followers snapshot has been kept to avoid misleading follow-back results. Try a fresh export.');
    if(role==='main'&&state.records.length&&!confirm('Replace the main following snapshot with '+names.length+' accounts? Decisions and labels for matching usernames will be kept. Download a backup first if you need the old list.')){notice('Import cancelled.');return}
    if(role==='main')state.records=mergeMain(state,names);
    else if(role==='followers')state.followers=names;
    else state.finstaFollowing=names;
    state.imports[role]={date:new Date().toISOString(),count:names.length,source:'Instagram export',complete:true};
    page=0;save();render();
    notice('Imported '+names.length+' unique accounts from '+entries+' entries.'+(invalid?' '+invalid+' invalid entries were skipped; check your source files.':'')+' Make sure this export belongs to @'+(role==='finsta'?'digitonka':'jpiyady')+'.'+(role==='followers'?' If you selected individual JSON files, include all followers parts together.':''),!!invalid);
  }catch(e){notice(e instanceof SyntaxError?'Could not read the JSON. Choose the Instagram export files.':e.message,true)}
  finally{busy=false;for(const id of ['mainImport','followersImport','finstaImport'])$(id).value=''}
}
for(const [id,role] of [['mainImport','main'],['followersImport','followers'],['finstaImport','finsta']])$(id).addEventListener('change',e=>importFiles([...e.target.files],role));
function filters(){return {query:$('search').value,decision:$('decisionFilter').value,topic:$('topicFilter').value,relationship:$('relationshipFilter').value,accountType:$('typeFilter').value,visibility:$('visibilityFilter').value}}
function followReview(){
  const available=state.followers!==null,followers=new Set(state.followers||[]),mutual=state.records.filter(r=>followers.has(r.username)).length;
  const date=state.imports.followers?.date;
  const parsedDate=typeof date==='string'?new Date(date):null;
  const dateText=parsedDate&&!Number.isNaN(parsedDate.getTime())?' · imported '+parsedDate.toLocaleDateString():'';
  $('followHelp').textContent=available?state.followers.length.toLocaleString()+' main followers loaded'+dateText+'. Follow-back results below apply to accounts in your main following list.':'Import @jpiyady’s Main followers in step 02 to see who follows you back. Until then, follow-back status stays unknown.';
  for(const option of $('relationshipFilter').options)option.disabled=!available&&['notFollowing','mutual'].includes(option.value);
  const chips=[['all','Everyone',state.records.length],['notFollowing','Not following me back',available?state.records.length-mutual:null],['mutual','Follows me back',available?mutual:null],['unknown','Status unknown',available?0:state.records.length]];
  $('relationshipViews').replaceChildren(...chips.map(([value,label,count])=>{
    const b=node('button','view-chip',label+' · '+(count===null?'Import followers':count.toLocaleString()));
    b.disabled=!available&&['notFollowing','mutual'].includes(value);
    b.setAttribute('aria-pressed',String($('relationshipFilter').value===value));
    b.onclick=()=>{$('relationshipFilter').value=value;page=0;render()};return b;
  }));
}
function render(){
  const list=state.records,mainView=$('listView').value==='main',shownNames=activeNames(),filtered=mainView?filterRecords(state,filters()):shownNames;
  $('mainFilters').hidden=!mainView;document.querySelector('.follow-review').hidden=!mainView;
  const reviewed=list.filter(r=>r.decision!=='review').length;
  const move=list.filter(r=>r.decision==='move'||r.decision==='both').length;
  const complete=list.filter(r=>r.decision==='move'&&followed(state,r)&&r.unfollowed||r.decision==='both'&&followed(state,r)||r.decision==='remove'&&r.unfollowed||r.decision==='main').length;
  $('stats').replaceChildren(...[[list.length,'Accounts imported'],[reviewed,'Decisions made'],[move,'For your Finsta'],[complete,'Plans completed']].map(([num,label])=>{
    const n=node('div','stat');n.append(node('strong','',num.toLocaleString()),node('span','',label));return n;
  }));
  $('progressBar').style.width=(list.length?reviewed/list.length*100:0)+'%';
  $('progressText').textContent=list.length?reviewed+' of '+list.length+' reviewed · '+(list.length-reviewed)+' still need your decision':'Your list will appear here after you import main following.';
  $('mainCount').textContent=list.length?list.length+' accounts imported':'Waiting for your export';
  $('followersCount').textContent=state.followers!==null?state.followers.length+' followers imported':'Needed for follow-back filters';
  $('finstaCount').textContent=state.finstaFollowing!==null?state.finstaFollowing.length+' following imported':'Optional';
  followReview();
  const pages=Math.max(1,Math.ceil(filtered.length/PAGE));page=Math.min(page,pages-1);
  const total=mainView?list.length:($('listView').value==='followers'?state.followers:state.finstaFollowing)?.length??0;
  $('resultSummary').textContent='Showing '+filtered.length.toLocaleString()+' of '+total.toLocaleString()+' accounts'+(mainView?' · filters work together':'');
  $('rows').replaceChildren();
  if(!filtered.length){
    const n=node('div','empty');
    n.append(node('strong','',total?'No accounts match these filters':'No accounts loaded for this list yet'),node('span','',total?'Reset your filters or label more profiles to expand your results.':'Use Get lists from Instagram, or import an export in the optional file section.'));
    $('rows').append(n);
  }else for(const r of filtered.slice(page*PAGE,(page+1)*PAGE))$('rows').append(mainView?row(r):listCard(r));
  $('prev').disabled=page===0;$('next').disabled=page>=pages-1;
  $('pageInfo').textContent=filtered.length?`${page*PAGE+1}–${Math.min((page+1)*PAGE,filtered.length)} of ${filtered.length}`:'0 accounts';
  $('csv').disabled=!shownNames.length;$('backup').disabled=!list.length&&state.followers===null&&state.finstaFollowing===null;
  for(const id of ['excel','docs','copyDocs'])$(id).disabled=!exportNames().length;
  renderSources();
}
function row(r){
  const card=node('article','account-row'),head=node('div'),heading=node('div','row-heading'),link=node('a','username','@'+r.username);
  link.href='https://www.instagram.com/'+encodeURIComponent(r.username)+'/';link.target='_blank';link.rel='noopener noreferrer';
  link.setAttribute('aria-label','Open @'+r.username+' on Instagram');
  heading.append(link,node('span','topic',hint(r.username)));head.append(heading);
  const relation=followBack(state,r),signals=node('div','signals');
  const relationText={unknown:'Follow-back unknown',mutual:'Follows you back · snapshot',notFollowing:'Not following you back · snapshot'};
  signals.append(node('span','relationship-badge '+relation,relationText[relation]));
  if(state.finstaFollowing?.includes(r.username))signals.append(node('span','','On Finsta in imported snapshot'));
  if((r.accountType||'unknown')==='unknown'&&pageHint(r))signals.append(node('span','page-hint','Possible page · keyword hint'));
  head.append(signals);
  const decision=node('div','row-decision'),label=node('label','','Decision'),select=node('select');
  select.id='decision-'+r.username;label.htmlFor=select.id;
  for(const [v,t] of Object.entries(DECISIONS)){const o=node('option','',t);o.value=v;select.append(o)}
  select.value=r.decision;
  select.addEventListener('change',()=>{
    if(r.unfollowed&&['main','both','review'].includes(select.value)){
      notice('This account is marked unfollowed on main. Check its current Instagram status and update the checkbox before changing this decision.',true);select.value=r.decision;return;
    }
    r.decision=select.value;save();render();
  });
  decision.append(label,select);card.append(head,decision);
  const metadata=node('div','profile-labels');
  metadata.append(profileSelect(r,'accountType','Account type',ACCOUNT_TYPES),profileSelect(r,'visibility','Profile visibility',VISIBILITIES));
  card.append(metadata);
  const checks=node('div','checks');
  if(['move','both'].includes(r.decision)){
    checks.append(checkbox('Follow request sent on Finsta',r.requested,false,v=>{r.requested=v;save()},r.username));
    const fromExport=!!state.finstaFollowing?.includes(r.username);
    checks.append(checkbox(fromExport?'On Finsta in imported snapshot':'Followed on Finsta / request accepted',followed(state,r),fromExport,v=>{
      if(!v&&r.unfollowed&&r.decision==='move'){notice('Check the main-account status before removing the Finsta confirmation.',true);render();return}
      r.followed=v;save();render();
    },r.username));
  }
  if(['move','remove'].includes(r.decision)||r.unfollowed)checks.append(checkbox('Unfollowed on main',r.unfollowed,!canUnfollow(state,r)&&!r.unfollowed,v=>{r.unfollowed=v;save();render()},r.username));
  if(r.decision==='move'&&!followed(state,r))checks.append(node('span','signals','Confirm the Finsta follow before marking main unfollowed.'));
  if(checks.childNodes.length)card.append(checks);
  const note=node('label','note'),input=node('input');input.type='text';input.maxLength=1000;
  input.placeholder='Add a note — how you know them, topic, or a reminder';input.value=r.note;input.setAttribute('aria-label','Notes for @'+r.username);
  input.addEventListener('input',()=>{r.note=input.value;save()});note.append(input);card.append(note);return card;
}
function profileSelect(r,field,title,values){
  const label=node('label','',title),select=node('select');select.setAttribute('aria-label',title+' for @'+r.username);
  for(const [v,t] of Object.entries(values)){const o=node('option','',t);o.value=v;select.append(o)}
  select.value=r[field]||'unknown';select.onchange=()=>{r[field]=select.value;save();render()};label.append(select);return label;
}
function checkbox(text,value,disabled,change,name){
  const l=node('label','check'+(disabled?' disabled':'')),i=node('input');i.type='checkbox';i.checked=value;i.disabled=disabled;
  i.setAttribute('aria-label',text+' for @'+name);i.addEventListener('change',()=>change(i.checked));l.append(i,document.createTextNode(text));return l;
}
function resetFilters(){for(const id of ['decisionFilter','topicFilter','relationshipFilter','typeFilter','visibilityFilter'])$(id).value='all';$('search').value='';page=0;render()}
for(const id of ['search','decisionFilter','topicFilter','relationshipFilter','typeFilter','visibilityFilter','listView','exportScope'])$(id).addEventListener(id==='search'?'input':'change',()=>{page=0;render()});
$('resetFilters').onclick=resetFilters;
$('prev').onclick=()=>{page--;render()};$('next').onclick=()=>{page++;render()};
$('backup').onclick=()=>download('following-sorted-backup-'+new Date().toISOString().slice(0,10)+'.json',JSON.stringify(state,null,2),'application/json');
$('csv').onclick=()=>{
  const names=activeNames();
  const content=$('listView').value==='main'?csv({...state,records:state.records.filter(r=>names.includes(r.username))}):[['Username','Profile URL','Followed by main','On Finsta'],...listRows(state,names)].map(row=>row.map(v=>'"'+String(v??'').replace(/^[=+@\-\t\r]/,"'$&").replaceAll('"','""')+'"').join(',')).join('\r\n');
  download('following-current-list.csv','\ufeff'+content,'text/csv;charset=utf-8');
};
$('restore').onchange=async e=>{
  try{
    const f=e.target.files[0];if(!f)return;if(f.size>30*1024*1024)throw Error('Backup is too large.');
    const restored=restoreState(JSON.parse(await f.text()));
    if((state.records.length||hasSaved)&&!confirm('Restore this backup and replace the workspace on this device?'))return;
    state=restored;save();resetFilters();notice('Backup restored.');
  }catch(err){notice(err.message,true)}finally{e.target.value=''}
};
$('clear').onclick=()=>{
  if(!confirm('Clear imported lists and progress from this browser? Download a backup first.'))return;
  try{localStorage.removeItem(KEY)}catch{notice('Could not clear browser storage.',true);return}
  state=emptyState();hasSaved=false;resetFilters();notice('Workspace cleared on this device. Downloaded backups are unchanged.');
};

function activeNames(){
  const view=$('listView').value,q=$('search').value.toLowerCase().trim();
  if(view==='main')return filterRecords(state,filters()).map(r=>r.username);
  return (view==='followers'?state.followers:state.finstaFollowing)?.filter(n=>!q||n.includes(q))||[];
}
function exportNames(){return $('exportScope').value==='all'?state.records.map(r=>r.username):activeNames()}
function listCard(name){
  const card=node('article','account-row'),a=node('a','username','@'+name);a.href='https://www.instagram.com/'+name+'/';a.target='_blank';a.rel='noopener noreferrer';
  const main=state.records.some(r=>r.username===name),finsta=state.finstaFollowing===null?'Unknown':state.finstaFollowing.includes(name)?'Yes':'No';
  card.append(a,node('p','muted','Followed by main: '+(main?'Yes':'No')+' · On Finsta: '+finsta));return card;
}
function renderSources(){
  $('sourceSummary').replaceChildren(...[['main','Main following',state.records.length],['followers','Main followers',state.followers?.length],['finsta','Finsta following',state.finstaFollowing?.length]].map(([key,label,count])=>{
    const n=node('div','source-item'),meta=state.imports[key];n.append(node('strong','',label),node('span','',count===undefined||(!meta&&!count)?'Not loaded':count.toLocaleString()+' accounts'),node('small','',meta?(meta.source||'Instagram export')+' · '+new Date(meta.date).toLocaleString():'Get this list to begin'));return n;
  }));
}
$('excel').onclick=()=>{const names=new Set(exportNames());download('following-sorted.xlsx',excel(state,state.records.filter(r=>names.has(r.username))),'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet')};
$('docs').onclick=()=>{download('following-sorted.docx',documentFile(state,exportNames(),$('exportScope').value==='all'?'All main following':$('listView').selectedOptions[0].textContent),'application/vnd.openxmlformats-officedocument.wordprocessingml.document');notice('Downloaded a Google Docs-compatible DOCX. Upload it in Google Drive and choose Open with Google Docs. It has not been saved to your Google account.')};
$('copyDocs').onclick=async()=>{try{await navigator.clipboard.writeText(plainDocument(state,exportNames(),$('exportScope').value==='all'?'All main following':$('listView').selectedOptions[0].textContent));notice('List copied. Open your Google document and paste it.')}catch{notice('Clipboard access was unavailable. Download the DOCX instead.',true)}};
const MARK='FOLLOWING_COMPANION_V1',pending=new Map();
function companion(action,role){return new Promise((resolve,reject)=>{
  const id=crypto.randomUUID(),timeout=setTimeout(()=>{pending.delete(id);reject(Error('Browser companion is not connected. Install it in desktop Chrome or Edge, then reload this app.'))},2500);
  pending.set(id,{resolve,reject,timeout});window.postMessage({marker:MARK,direction:'to-extension',action,role,id},location.origin);
})}
function acceptCapture(capture){
  capture=validateCapture(capture);const names=capture.names;
  if(state.imports[capture.role]&&!confirm('Load '+names.length+' accounts from this browser capture and replace the previous '+capture.role+' list? Existing decisions and labels for matching main accounts will be kept.'))return;
  if(capture.role==='main')state.records=mergeMain(state,names);else if(capture.role==='followers')state.followers=names;else state.finstaFollowing=names;
  state.imports[capture.role]={date:typeof capture.date==='string'&&!Number.isNaN(Date.parse(capture.date))?capture.date:new Date().toISOString(),count:names.length,source:'Browser capture (user confirmed complete)',complete:true};
  $('listView').value=capture.role;save();resetFilters();notice('Loaded '+names.length+' accounts from Instagram’s displayed list. Completeness was confirmed by you; verify the count before using follow-back comparisons.');
}
window.addEventListener('message',e=>{
  if(e.source!==window||e.origin!==location.origin||e.data?.marker!==MARK||e.data.direction!=='to-app')return;
  const {id,action,result}=e.data;
  if(id&&pending.has(id)){const p=pending.get(id);clearTimeout(p.timeout);pending.delete(id);result?.ok?p.resolve(result):p.reject(Error(result?.error||'Companion request failed.'));return}
  if(action==='captured'&&result?.ok){try{acceptCapture(result.snapshot)}catch(error){notice(error.message,true)}}
});
$('setupCompanion').onclick=()=>$('companionDialog').showModal();$('closeCompanion').onclick=()=>$('companionDialog').close();
$('getLists').onclick=async()=>{
  const b=$('getLists');b.disabled=true;
  try{await companion('ping');await companion('start',$('captureRole').value);$('captureStatus').textContent='Instagram opened in another tab. Use its companion panel to read, verify and send this list back. No accounts have been followed or unfollowed.'}
  catch(error){$('captureStatus').textContent=error.message;$('companionDialog').showModal()}
  finally{b.disabled=false}
};
$('loadCaptured').onclick=async()=>{try{const r=await companion('snapshots'),capture=r.snapshots[$('captureRole').value];if(!capture)throw Error('No saved capture for this list. Choose Get lists from Instagram first.');acceptCapture(capture)}catch(e){notice(e.message,true)}};
companion('ping').then(()=>{$('connectionStatus').textContent='Browser companion connected';$('captureStatus').textContent='Choose a list and press Get lists from Instagram. Sign in only on Instagram, then use the companion panel to collect it.'}).catch(()=>{$('connectionStatus').textContent='Desktop companion not connected'});
render();
