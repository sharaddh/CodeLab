const {test}=require("node:test");
const assert=require("node:assert/strict");
const solutions=require("../data/solutions.json");

test("each curated Python approach has a complete replay with matching line numbers",()=>{
  let count=0;
  for(const {slug,approaches} of solutions){
    const recordings=require("../public/lessons/"+slug+".json");
    assert.equal(recordings.length,approaches.length,slug);
    for(const [i,{source,steps,stdout}] of recordings.entries()){
      const lines=(source||approaches[i].python).split("\n");
      assert.ok(steps.length>1,slug);
      assert.equal(steps.at(-1)[1],"return",slug);
      assert.equal(steps.at(-1)[2],"<module>",slug);
      assert.ok(stdout.length,slug);
      for(const [line,type,fn,depth,patch,removed] of steps){
        assert.ok(line>0&&line<=lines.length,slug);
        assert.ok(fn&&depth>0,slug);
        assert.ok(patch&&Array.isArray(removed),slug);
        if(type==="exception") assert.ok(["GeneratorExit","StopIteration"].includes(patch.type),slug);
      }
      count++;
    }
  }
  assert.equal(count,solutions.length*3);
});

test("Two Sum trace records the map entry and the returned pair",()=>{
  const lesson=require("../public/lessons/two-sum.json")[1];
  assert.ok(lesson.steps.some(step=>step[4].seen?._map?.["2"]===0));
  assert.deepEqual(lesson.steps.find(step=>step[1]==="return")[6]._arr,[0,1]);
  assert.equal(lesson.stdout,"[0, 1]");
});
