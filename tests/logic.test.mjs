import test from 'node:test';
import assert from 'node:assert/strict';
import {deflateRawSync} from 'node:zlib';
import {username,parseAccounts,mergeMain,emptyState,restoreState,canUnfollow,followed,csv,zipLists} from '../dist/logic.mjs';
const following={relationships_following:[{title:'Person.One',string_list_data:[{value:'Person.One'}]},{title:'TechExample'},{title:'person.one'},{title:'bad/name'}]};
test('following import counts every entry, deduplicates, flags invalid names',()=>{assert.deepEqual(parseAccounts(following,'following'),{names:['person.one','techexample'],entries:4,invalid:1})});
test('followers import supports split-file array schema and Instagram profile URLs',()=>{assert.deepEqual(parseAccounts([{string_list_data:[{href:'https://www.instagram.com/_u/Example'}]}],'followers').names,['example']);assert.throws(()=>parseAccounts(following,'followers'))});
test('only valid Instagram usernames and profile origins become links',()=>{for(const s of['https://evil.example/person','<img onerror=x>','../test','javascript:alert(1)','x'.repeat(31)])assert.equal(username(s),null);assert.equal(username('@Digitonka'),'digitonka')});
test('refreshing the main export retains decisions and notes for matching accounts',()=>{const s=emptyState();s.records=[{username:'friend',decision:'main',note:'University'}];const next=mergeMain(s,['friend','new']);assert.equal(next[0].note,'University');assert.equal(next[1].decision,'review');assert.equal(next.length,2)});
test('move requires a confirmed follow rather than a pending request',()=>{const s=emptyState(),r={username:'private.person',decision:'move',requested:true};assert.equal(canUnfollow(s,r),false);r.followed=true;assert.equal(canUnfollow(s,r),true);r.followed=false;s.finstaFollowing=['private.person'];assert.equal(followed(s,r),true);assert.equal(canUnfollow(s,r),true);r.decision='main';assert.equal(canUnfollow(s,r),false)});
test('backup roundtrip preserves decisions and rejects other accounts and duplicates',()=>{const s=emptyState();s.records=mergeMain(s,['friend']);s.records[0].note='Known personally';assert.deepEqual(restoreState(JSON.parse(JSON.stringify(s))),s);assert.throws(()=>restoreState({...s,main:'other'}));assert.throws(()=>restoreState({...s,records:[s.records[0],s.records[0]]}))});
test('CSV escapes quotes and spreadsheet formulas in user notes',()=>{const s=emptyState();s.records=mergeMain(s,['friend']);s.records[0].note='=HYPERLINK("bad")';const text=csv(s);assert.ok(text.includes('"\'=HYPERLINK(""bad"")"'));assert.ok(text.includes('https://www.instagram.com/friend/'))});
function zip(data,method=8){const raw=Buffer.from(JSON.stringify(data)),body=method===8?deflateRawSync(raw):raw,name=Buffer.from('connections/followers_and_following/following.json'),local=Buffer.alloc(30),central=Buffer.alloc(46),end=Buffer.alloc(22);local.writeUInt32LE(0x04034b50);local.writeUInt16LE(method,8);local.writeUInt32LE(body.length,18);local.writeUInt32LE(raw.length,22);local.writeUInt16LE(name.length,26);central.writeUInt32LE(0x02014b50);central.writeUInt16LE(method,10);central.writeUInt32LE(body.length,20);central.writeUInt32LE(raw.length,24);central.writeUInt16LE(name.length,28);end.writeUInt32LE(0x06054b50);end.writeUInt16LE(1,8);end.writeUInt16LE(1,10);end.writeUInt32LE(central.length+name.length,12);end.writeUInt32LE(local.length+name.length+body.length,16);return new File([local,name,body,central,name,end],'export.zip')}
test('ZIP imports handle deflated and stored entries',async()=>{for(const method of[0,8])assert.deepEqual((await zipLists(zip(following,method),'following'))[0].names,['person.one','techexample'])});
test('ZIP reader rejects wrong list type and malformed archives',async()=>{await assert.rejects(()=>zipLists(zip(following),'followers'),/No followers/);await assert.rejects(()=>zipLists(new File(['bad'],'export.zip'),'following'),/Could not read/) });

test('follow-back status stays unknown without a followers export',async()=>{
  const {followBack,filterRecords}=await import('../dist/logic.mjs');
  const s=emptyState();s.records=mergeMain(s,['friend','page']);
  assert.equal(followBack(s,s.records[0]),'unknown');
  assert.equal(filterRecords(s,{relationship:'notFollowing'}).length,0);
  assert.equal(filterRecords(s,{relationship:'unknown'}).length,2);
  s.followers=['friend'];
  assert.equal(followBack(s,s.records[0]),'mutual');
  assert.deepEqual(filterRecords(s,{relationship:'notFollowing'}).map(r=>r.username),['page']);
});
test('follow-back, type, visibility, topic, decision and search filters combine',async()=>{
  const {filterRecords}=await import('../dist/logic.mjs');
  const s=emptyState();s.records=mergeMain(s,['perfume.news','friend','tech.news']);
  s.followers=['friend'];
  Object.assign(s.records[0],{accountType:'information',visibility:'public',decision:'move',note:'Read for reviews'});
  Object.assign(s.records[1],{accountType:'person',visibility:'private'});
  Object.assign(s.records[2],{accountType:'business',visibility:'private'});
  const f={relationship:'notFollowing',accountType:'pages',visibility:'public',topic:'Fragrance',decision:'move',query:'reviews'};
  assert.deepEqual(filterRecords(s,f).map(r=>r.username),['perfume.news']);
  assert.equal(filterRecords(s,{...f,visibility:'private'}).length,0);
});
test('username hints do not assert type or public visibility',async()=>{
  const {filterRecords}=await import('../dist/logic.mjs');
  const s=emptyState();s.records=mergeMain(s,['tech.news','friend']);
  assert.equal(filterRecords(s,{accountType:'pages'}).length,0);
  assert.equal(filterRecords(s,{visibility:'public'}).length,0);
  assert.deepEqual(filterRecords(s,{accountType:'candidates'}).map(r=>r.username),['tech.news']);
  s.records[0].accountType='person';
  assert.equal(filterRecords(s,{accountType:'candidates'}).length,0);
});
test('old backups migrate labels without losing notes or decisions',()=>{
  const s=emptyState();s.records=[{username:'friend',decision:'main',requested:false,followed:false,unfollowed:false,note:'A friend'}];
  const migrated=restoreState(s);
  assert.equal(migrated.records[0].accountType,'unknown');
  assert.equal(migrated.records[0].visibility,'unknown');
  assert.equal(migrated.records[0].note,'A friend');
  assert.equal(migrated.records[0].decision,'main');
  migrated.records[0].accountType='person';migrated.records[0].visibility='private';
  assert.deepEqual(restoreState(JSON.parse(JSON.stringify(migrated))),migrated);
  assert.equal(mergeMain(migrated,['friend'])[0].visibility,'private');
});
test('empty valid followers snapshot differs from missing followers data',async()=>{
  const {filterRecords}=await import('../dist/logic.mjs');
  const s=emptyState();s.records=mergeMain(s,['friend']);s.followers=[];
  assert.equal(filterRecords(s,{relationship:'notFollowing'}).length,1);
  assert.equal(filterRecords(s,{relationship:'unknown'}).length,0);
});
test('CSV carries labels and follow-back evidence',()=>{
  const s=emptyState();s.records=mergeMain(s,['friend']);s.followers=[];
  Object.assign(s.records[0],{accountType:'information',visibility:'public'});
  const text=csv(s);
  assert.ok(text.includes('Not following back in export'));
  assert.ok(text.includes('Information / interest page'));
  assert.ok(text.includes('Public'));
});
