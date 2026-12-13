import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
test('companion accepts approved app hosts and rejects other Pages projects',()=>{
  const context={URL,chrome:{runtime:{onMessage:{addListener(){}}}}};
  vm.createContext(context);
  vm.runInContext(fs.readFileSync(new URL('../companion/background.js',import.meta.url),'utf8'),context);
  for(const url of ['https://following-sorted-jpiyady.jpiyady.chatgpt.site/','https://johnbarsisa.github.io/following-sorted/','https://johnbarsisa.github.io/following-sorted/index.html'])assert.equal(context.isApp(url),true);
  for(const url of ['https://johnbarsisa.github.io/','https://johnbarsisa.github.io/other-project/','https://johnbarsisa.github.io/following-sorted-other/','https://evil.example/following-sorted/','not a URL'])assert.equal(context.isApp(url),false);
});
