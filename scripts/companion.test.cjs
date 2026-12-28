const { test } = require("node:test");
const assert = require("node:assert/strict");
const { executeCode, debugTrace } = require("../companion-server/server");

async function python(handler, code, input = "") {
  let response;
  await handler({ body: { language: "python", code, input } }, {
    json(result) { response = result; }
  });
  assert.ok(response.ok, response.stderr);
  return response;
}

test("Run sends input and EOF", async () => {
  const result = await python(executeCode, "import sys\nprint(sys.stdin.read().upper())", "hello");
  assert.equal(result.stdout.trim(), "HELLO");
});

test("Trace preserves snapshots, function results and stdout", async () => {
  const result = await python(debugTrace, [
    "def double(a):", "    a[0] *= 2", "    return a[0]",
    "items = [int(input())]", "print(double(items))"
  ].join("\n"), "7");
  assert.equal(result.stdout, "14");
  const frames = result.events.filter(e => e.fn === "double");
  assert.deepEqual(frames[0].vars.a._arr, [7]);
  assert.deepEqual(frames.at(-1).vars.a._arr, [14]);
  assert.equal(frames.at(-1).result, 14);
});

test("Python exceptions include the failing line", async () => {
  const { events } = await python(debugTrace, "x = 0\nprint(1/x)");
  assert.ok(events.some(e => e.type === "exception" && e.line === 2 && /division/.test(e.vars.error)));
});

test("Marker text and infinity do not break trace parsing", async () => {
  const { events } = await python(debugTrace, "s = '__LC_TRACE__'\nx = float('inf')");
  assert.equal(events.at(-1).vars.s, "__LC_TRACE__");
  assert.equal(events.at(-1).vars.x, "inf");
});

const { spawnSync } = require("node:child_process");
for (const [language, compiler, code] of [
  ["cpp", "g++", "#include <iostream>\nint main(){int x; std::cin >> x; std::cout << x*2;}"],
  ["java", "javac", "public class Main { public static void main(String[] args) { System.out.println(new java.util.Scanner(System.in).nextInt()*2); } }"]
]) {
  const available = spawnSync(compiler, [compiler === "javac" ? "-version" : "--version"]).status === 0;
  test(language + " reads standard input", { skip: !available && compiler + " unavailable" }, async () => {
    let response;
    await executeCode({ body: { language, code, input: "21" } }, { json(data) { response = data; } });
    assert.ok(response.ok, response.stderr);
    assert.equal(response.stdout.trim(), "42");
  });
}

test("Node snapshots stop at cycles and maintain tree positions",async()=>{
  const {events}=await python(debugTrace,[
    "class Node: pass",
    "head = Node()",
    "head.val, head.next = 5, head",
    "root = Node()",
    "root.val, root.left, root.right = 1, None, Node()",
    "root.right.val = 2"
  ].join("\n"));
  const {head, root}=events.at(-1).vars;
  assert.equal(head.cycle,0);
  assert.deepEqual(head._arr,[5]);
  assert.deepEqual(root._arr,[1,null,2]);
});

test("Graph snapshots preserve neighbors and terminate on a cycle",async()=>{
  const {events}=await python(debugTrace,[
    "class Node: pass",
    "a,b = Node(),Node()",
    "a.val,b.val = 1,2",
    "a.neighbors,b.neighbors=[b],[a]"
  ].join("\n"));
  const {a}=events.at(-1).vars;
  assert.equal(a.focus,"1");
  assert.deepEqual(a._map,{"1":["2"],"2":["1"]});
});
