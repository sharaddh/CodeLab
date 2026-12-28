// Launch both processes on loopback and shut down the pair together.
const {spawn}=require("node:child_process");
const {existsSync}=require("node:fs");
if(!existsSync(".next/BUILD_ID")){
  console.error("Build the app first with npm run build.");
  process.exit(1);
}
const web=spawn(process.execPath,[require.resolve("next/dist/bin/next"),"start","-H","127.0.0.1","-p","3214"],{stdio:"inherit"});
const runner=spawn(process.execPath,["companion-server/server.js"],{
  stdio:"inherit",env:{...process.env,PORT:"3001",APP_ORIGINS:"http://127.0.0.1:3214,http://localhost:3214"}
});
let closing=false;
function stop(code){
  if(closing)return;
  closing=true;
  process.exitCode=code;
  for(const proc of [web,runner])if(proc.exitCode===null)proc.kill();
}
for(const proc of [web,runner])proc.once("exit",code=>stop(code??1));
for(const signal of ["SIGTERM","SIGINT"])process.on(signal,()=>stop(0));
