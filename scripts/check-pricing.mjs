import assert from "node:assert/strict";
import {validateFeed} from "./pricing-sync.mjs";
const model={id:"x",provider:"openai",inputPrice:2,outputPrice:10,cacheReadPrice:0.2};
const feed={openai:{models:{x:{cost:{input:3,output:11,cache_read:0.22}}}}};
const first=validateFeed(feed,[model]);
assert.equal(first.fresh,1);
assert.equal(first.rates.x.inputPrice,3);
for(const invalid of [0,-3,100,undefined,"2",NaN]){
  feed.openai.models.x.cost.input=invalid;
  assert.deepEqual(validateFeed(feed,[model],first.rates).rates,first.rates);
}
assert.deepEqual(validateFeed({},[model],first.rates).rates,first.rates);
assert.equal(validateFeed({},[{...model,provider:"deepseek"}]).pinned.length,1);
console.log("Sync validation checks passed");
