import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import fs from 'node:fs';
import {emptyState,mergeMain} from '../dist/logic.mjs';
import {excel,documentFile,zipStore,crc32,xml} from '../dist/office.mjs';
function unzip(bytes){const v=new DataView(bytes.buffer,bytes.byteOffset,bytes.byteLength),out={};let p=0;while(v.getUint32(p,true)===0x04034b50){const len=v.getUint32(p+18,true),nl=v.getUint16(p+26,true),xl=v.getUint16(p+28,true),start=p+30+nl+xl,name=new TextDecoder().decode(bytes.slice(p+30,p+30+nl)),data=bytes.slice(start,start+len);assert.equal(crc32(data),v.getUint32(p+14,true));out[name]=new TextDecoder().decode(data);p=start+len}return out}
test('office ZIP stores UTF-8 content with valid checksums',()=>{assert.equal(crc32(new TextEncoder().encode('123456789')),0xcbf43926);assert.equal(unzip(zipStore({'unicode.txt':'Café 🌍'}))['unicode.txt'],'Café 🌍')});
test('Excel keeps lists on separate sheets and uses text cells for formula-like notes',()=>{const s=emptyState();s.records=mergeMain(s,['friend']);s.records[0].note='=HYPERLINK("bad") <test>';s.followers=['fan'];s.finstaFollowing=['page'];const files=unzip(excel(s));assert.ok(files['xl/workbook.xml'].includes('Main followers'));assert.ok(files['xl/worksheets/sheet1.xml'].includes('=HYPERLINK(&quot;bad&quot;) &lt;test&gt;'));assert.ok(!files['xl/worksheets/sheet1.xml'].includes('<f>'));assert.ok(files['xl/worksheets/sheet2.xml'].includes('fan'));assert.ok(files['xl/worksheets/sheet3.xml'].includes('page'))});
test('DOCX includes the selected accounts and XML-safe notes',()=>{const s=emptyState();s.records=mergeMain(s,['friend','other']);s.records[0].note='A&B <friend>';const files=unzip(documentFile(s,['friend']));assert.ok(files['word/document.xml'].includes('A&amp;B &lt;friend&gt;'));assert.ok(!files['word/document.xml'].includes('@other'));assert.ok(files['[Content_Types].xml'].includes('wordprocessingml'))});
test('capture recognises only username profile anchors, not navigation or posts',()=>{const context={URL};vm.createContext(context);vm.runInContext(fs.readFileSync(new URL('../companion/capture-core.js',import.meta.url),'utf8'),context);const c=context.FollowingCapture;assert.equal(c.accountFromLink('/friend/','friend'),'friend');assert.equal(c.accountFromLink('/friend/','Friend name'),null);assert.equal(c.accountFromLink('/p/abc/','abc'),null);assert.equal(c.accountFromLink('https://other.example/friend/','friend'),null);assert.equal(c.accountFromLink('/accounts/','accounts'),null);assert.equal(c.isBlocked('Try again later'),true);assert.equal(c.isBlocked('Followers'),false)});
test('captures must match the authorised account and be confirmed complete',async()=>{
  const {validateCapture}=await import('../dist/capture-data.mjs');
  const good={role:'main',owner:'jpiyady',complete:true,names:['friend','friend']};
  assert.deepEqual(validateCapture(good).names,['friend']);
  for(const change of [{complete:false},{owner:'another.person'},{names:['<script>']},{role:'followers',names:[]},{role:'other'}])assert.throws(()=>validateCapture({...good,...change}));
});
