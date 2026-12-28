// Offline only. Run manually after reviewing changes to the bundled Python solutions.
// Each sample runs locally with the privileges of the current user.
const { TRACER_TEMPLATE } = require("../companion-server/server");
const { spawnSync } = require("node:child_process");
const { mkdtempSync, writeFileSync, rmSync, mkdirSync } = require("node:fs");
const { tmpdir } = require("node:os");
const { join } = require("node:path");
const solutions = require("../data/solutions.json");

// Keep the demonstration small enough to follow without changing the library.
function demo(slug, code) {
  if (slug === "random-pick-with-weight") return code.replace("range(10000)", "range(8)");
  if (slug === "minimum-window-substring") return code.replace("ADOBECODEBANC", "ADOBAC");
  if (slug === "find-median-from-data-stream") return code.replace("OFFSET = 100000", "OFFSET = 5").replace("SIZE = 200001","SIZE = 11");
  if (slug === "sudoku-solver") {
    const rows = [".34678912","672195348","198342567","859761423","426853791","713924856","961537284","287419635","34528617."];
    return code.replace(/\nboard = \[.*?\n\]/s, "\nboard = "+ JSON.stringify(rows.map(r=>[...r])));
  }
  return code;
}

function record(code) {
  const cwd = mkdtempSync(join(tmpdir(), "lab-example-"));
  try {
    writeFileSync(join(cwd,"user.py"), code);
    const runner = TRACER_TEMPLATE.replace("max_events=600", "max_events=2400").replace("events=[]", "import random\nrandom.seed(42)\nevents=[]");
    const run = spawnSync("python3", ["-S","-c",runner], {
      cwd, timeout: 5000, encoding:"utf8", maxBuffer: 16*1024*1024, env: {PATH:process.env.PATH, PYTHONHASHSEED:"0"}
    });
    if (run.status !== 0) throw Error(run.error?.message || run.stderr);
    const [stdout, text] = run.stdout.split("__LC_TRACE__");
    const events = JSON.parse(text);
    if (events.at(-1).type === "exception") console.warn("Incomplete", events.at(-1).vars.error);
    // Store only differences in consecutive snapshots, resetting on scope changes.
    let prev;
    const steps = events.map(e => {
      const same = prev && prev.depth === e.depth && prev.fn === e.fn;
      const vars = Object.fromEntries(Object.entries(e.vars).filter(([key,v])=>!same || JSON.stringify(v)!==JSON.stringify(prev.vars[key])));
      const removed = same ? Object.keys(prev.vars).filter(key=>!Object.hasOwn(e.vars,key)) : [];
      prev = e;
      return [e.line,e.type,e.fn,e.depth,vars,removed,e.result];
    });
    return { stdout:stdout.trim(), steps };
  } finally { rmSync(cwd,{recursive:true,force:true}); }
}
mkdirSync("public/lessons",{recursive:true});
for (const solution of solutions) {
  if (process.argv[2] && process.argv[2] !== solution.slug) continue;
  const lessons = solution.approaches.map((a,i)=>{
    console.log(solution.slug,i);
    const source = demo(solution.slug,a.python);
    const result = record(source);
    if (source !== a.python) result.source = source;
    return result;
  });
  writeFileSync("public/lessons/"+solution.slug+".json", JSON.stringify(lessons)+"\n");
}
