import fs from 'node:fs';
import path from 'node:path';
import {zipStore} from '../dist/office.mjs';
const companion={};for(const name of fs.readdirSync('companion'))if(fs.statSync(path.join('companion',name)).isFile())companion[name]=fs.readFileSync(path.join('companion',name));
fs.writeFileSync('dist/following-sorted-companion.zip',zipStore(companion));
const files={};
for(const root of ['dist','companion','tests','scripts','.github']){
 const walk=dir=>{for(const e of fs.readdirSync(dir,{withFileTypes:true})){const p=path.join(dir,e.name);if(e.isDirectory())walk(p);else if(!p.endsWith('.zip'))files[p]=fs.readFileSync(p)}};walk(root);
}
for(const p of ['README.md','package.json','.gitignore'])files[p]=fs.readFileSync(p);
files['dist/following-sorted-companion.zip']=fs.readFileSync('dist/following-sorted-companion.zip');
fs.writeFileSync('dist/following-sorted-source.zip',zipStore(files));
console.log('Packaged companion and source downloads. No account data included.');
