export const DECISIONS={review:'Needs review',main:'Keep on main',move:'Move to Finsta',both:'Keep on both',remove:'Unfollow entirely'};
export const ACCOUNT_TYPES={unknown:'Not classified',person:'Personal account',creator:'Creator / public figure',business:'Business / brand',information:'Information / interest page',community:'Community / organisation'};
export const VISIBILITIES={unknown:'Not checked',public:'Public',private:'Private'};
export const emptyState=()=>({schema:1,main:'jpiyady',finsta:'digitonka',records:[],followers:null,finstaFollowing:null,imports:{}});
export function username(value){if(typeof value!=='string')return null;let v=value.trim().replace(/^@/,'');if(/^https?:/i.test(v)){try{const u=new URL(v);if(!['instagram.com','www.instagram.com'].includes(u.hostname.toLowerCase()))return null;v=decodeURIComponent(u.pathname.replace(/^\/_u\//,'/').split('/').filter(Boolean)[0]||'')}catch{return null}}return /^[a-z0-9._]{1,30}$/i.test(v)?v.toLowerCase():null}
export function parseAccounts(data,kind){let entries;if(kind==='followers'){entries=Array.isArray(data)?data:data?.relationships_followers}else{entries=data?.relationships_following}if(!Array.isArray(entries))throw Error('This is not a '+(kind==='followers'?'followers':'following')+' JSON file. Check which export you selected.');const names=[];let invalid=0;for(const entry of entries){const vals=entry?.string_list_data;const name=username(vals?.[0]?.value)||username(entry?.title)||username(vals?.[0]?.href);if(name)names.push(name);else invalid++}return {names:[...new Set(names)],entries:entries.length,invalid}}
export function hint(name){if(/perfume|fragrance|parfum|oud|scents|rayhaan|xerjoff|lattafa/.test(name))return 'Fragrance';if(/football|soccer|premierleague|fifa|uefa|madrid|chelsea|arsenal|manutd/.test(name))return 'Football';if(/tech|coding|devops|programming|cyber|openai|microsoft|nvidia/.test(name))return 'Technology';return 'Unclassified'}
export function mergeMain(state,names){const old=new Map(state.records.map(r=>[r.username,r]));return names.map(n=>old.get(n)||{username:n,decision:'review',requested:false,followed:false,unfollowed:false,note:'',accountType:'unknown',visibility:'unknown'})}
export function followed(state,r){return r.followed||!!state.finstaFollowing?.includes(r.username)}
export function canUnfollow(state,r){return r.decision==='remove'||(r.decision==='move'&&followed(state,r))}
export function restoreState(data){if(data?.schema!==1||data.main!=='jpiyady'||data.finsta!=='digitonka'||!Array.isArray(data.records))throw Error('This backup does not belong to this review workspace.');if(data.records.length>100000)throw Error('Backup is too large.');const seen=new Set();const records=data.records.map(r=>{const n=username(r.username);if(!n||seen.has(n)||!Object.hasOwn(DECISIONS,r.decision))throw Error('Backup contains an invalid or duplicate account.');seen.add(n);return{username:n,decision:r.decision,requested:!!r.requested,followed:!!r.followed,unfollowed:!!r.unfollowed,note:typeof r.note==='string'?r.note.slice(0,1000):'',accountType:Object.hasOwn(ACCOUNT_TYPES,r.accountType)?r.accountType:'unknown',visibility:Object.hasOwn(VISIBILITIES,r.visibility)?r.visibility:'unknown'}});const list=v=>{if(v===null||v===undefined)return null;if(!Array.isArray(v)||v.length>100000)throw Error('Invalid list in backup.');return[...new Set(v.map(x=>{const n=username(x);if(!n)throw Error('Invalid username in backup.');return n}))]};return{...emptyState(),records,followers:list(data.followers),finstaFollowing:list(data.finstaFollowing),imports:data.imports&&typeof data.imports==='object'?data.imports:{}}}
export function followBack(state,record){
  if(state.followers===null||state.followers===undefined)return 'unknown';
  return state.followers.includes(record.username)?'mutual':'notFollowing';
}
export function pageHint(record){
  return hint(record.username)!=='Unclassified'||/news|magazine|dailyfacts|factsdaily|tutorial|education|updates|motors|shop|store|officialclub/.test(record.username);
}
export function filterRecords(state,filters={}){
  const {query='',decision='all',topic='all',relationship='all',accountType='all',visibility='all'}=filters;
  const q=query.toLowerCase().trim();
  const followers=state.followers===null||state.followers===undefined?null:new Set(state.followers);
  return state.records.filter(r=>{
    const type=r.accountType||'unknown', privacy=r.visibility||'unknown';
    const relation=followers===null?'unknown':followers.has(r.username)?'mutual':'notFollowing';
    return (!q||(r.username+' '+r.note).toLowerCase().includes(q))
      &&(decision==='all'||r.decision===decision)
      &&(topic==='all'||hint(r.username)===topic)
      &&(relationship==='all'||relation===relationship)
      &&(visibility==='all'||privacy===visibility)
      &&(accountType==='all'||accountType===type
        ||accountType==='pages'&&['creator','business','information','community'].includes(type)
        ||accountType==='candidates'&&type==='unknown'&&pageHint(r));
  });
}
export function csv(state){
  const cell=v=>'"'+String(v??'').replace(/^[=+@\-\t\r]/,"'$&").replaceAll('"','""')+'"';
  const relationships={unknown:'Unknown — import followers',mutual:'Follows back in export',notFollowing:'Not following back in export'};
  return [['Username','Profile','Decision','Follow-back status (export)','Account type (manual)','Visibility (manual)','Follow request sent','Followed on Finsta (manual or export)','Unfollowed on main','Notes'],
    ...state.records.map(r=>[r.username,'https://www.instagram.com/'+r.username+'/',DECISIONS[r.decision],relationships[followBack(state,r)],ACCOUNT_TYPES[r.accountType||'unknown'],VISIBILITIES[r.visibility||'unknown'],r.requested,followed(state,r),r.unfollowed,r.note])]
    .map(row=>row.map(cell).join(',')).join('\r\n');
}
// Read only matching account-list entries in ZIP central directory; ignore all other files.
export async function zipLists(file,kind){if(file.size>100*1024*1024)throw Error('ZIP is larger than 100 MB. Export only Followers and following, or choose the extracted JSON files.');const bytes=new Uint8Array(await file.arrayBuffer()),v=new DataView(bytes.buffer);let e=-1;for(let p=bytes.length-22;p>=Math.max(0,bytes.length-65557);p--){if(v.getUint32(p,true)===0x06054b50&&p+22+v.getUint16(p+20,true)===bytes.length){e=p;break}}if(e<0)throw Error('Could not read this ZIP. Try the extracted JSON files.');if(v.getUint16(e+4,true)||v.getUint16(e+6,true))throw Error('Split ZIPs are unsupported. Choose the JSON files.');const count=v.getUint16(e+10,true);let p=v.getUint32(e+16,true),total=0;const results=[];for(let i=0;i<count;i++){if(p+46>bytes.length||v.getUint32(p,true)!==0x02014b50)throw Error('Invalid ZIP directory.');const flags=v.getUint16(p+8,true),method=v.getUint16(p+10,true),compressed=v.getUint32(p+20,true),size=v.getUint32(p+24,true),nl=v.getUint16(p+28,true),xl=v.getUint16(p+30,true),cl=v.getUint16(p+32,true),offset=v.getUint32(p+42,true);if(p+46+nl+xl+cl>bytes.length)throw Error('Invalid ZIP entry.');const path=new TextDecoder().decode(bytes.subarray(p+46,p+46+nl)),base=path.split('/').pop();p+=46+nl+xl+cl;const matches=kind==='followers'?/^followers(?:_\d+)?\.json$/i.test(base):/^following(?:_\d+)?\.json$/i.test(base);if(!matches)continue;total+=size;if(flags&1||size>20*1024*1024||total>30*1024*1024||offset+30>bytes.length||v.getUint32(offset,true)!==0x04034b50)throw Error('ZIP entry is encrypted, oversized, or invalid. Choose the extracted JSON files.');const start=offset+30+v.getUint16(offset+26,true)+v.getUint16(offset+28,true);if(start+compressed>bytes.length)throw Error('ZIP entry is incomplete.');let raw=bytes.subarray(start,start+compressed);if(method===8){let stream;try{stream=new Blob([raw]).stream().pipeThrough(new DecompressionStream('deflate-raw'))}catch{throw Error('ZIP extraction is unavailable in this browser. Unzip in Files and choose the JSON files.')}const reader=stream.getReader(),parts=[];let actual=0;while(true){const {done,value}=await reader.read();if(done)break;actual+=value.length;if(actual>size||actual>20*1024*1024){await reader.cancel();throw Error('ZIP expanded beyond its declared size.')}parts.push(value)}raw=new Uint8Array(await new Blob(parts).arrayBuffer())}else if(method!==0)throw Error('Unsupported ZIP compression. Choose the extracted JSON files.');if(raw.length!==size)throw Error('ZIP entry size mismatch.');results.push(parseAccounts(JSON.parse(new TextDecoder().decode(raw)),kind))}if(!results.length)throw Error('No '+(kind==='followers'?'followers_*.json':'following.json')+' found in this ZIP. Check the account export.');return results}
