import test from "node:test";
import assert from "node:assert/strict";
import {applyResource,parseResource,metadataKey} from "./resource.mjs";

test("importa a projeção pública e preserva metadados de outras extensões", () => {
  const token={metadata:{other:1}};
  const resource={format:"mesa-resource-v1",campaign:"mesa-a",id:"pv",name:"PV",value:3,max:10};
  applyResource(token,{...resource,unused:"ignorar"});
  assert.deepEqual(token.metadata,{other:1,[metadataKey]:resource});
  applyResource(token,{...resource,value:0});
  assert.equal(token.metadata[metadataKey].value,0);
  assert.throws(()=>applyResource(token,{...resource,campaign:"mesa-b"}));
  assert.throws(()=>parseResource({...resource,value:11}));
  assert.throws(()=>parseResource({...resource,max:0}));
});
