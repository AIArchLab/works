"use strict";
// Direct child processes: never infer process start from a scheduled job.
const fs=require("fs"), cp=require("child_process");
async function main() {
  const spec=JSON.parse(fs.readFileSync(process.argv[2],"utf8"));
  const states={};
  for (const job of spec.jobs) states[job.id]={id:job.id,started:false,closed:false,timedOut:false,code:null,signal:null};
  const save=()=>fs.writeFileSync(spec.report,JSON.stringify(states));
  save();
  async function launch(job) {
    const st=states[job.id];
    let out,err,child,timer;
    try {
      out=fs.openSync(job.out,"w"); err=fs.openSync(job.err,"w");
      child=cp.spawn(process.execPath,[spec.harness,job.input],{
        cwd:spec.cwd, env:{...process.env,MUTANT:"1",SLATE_RUN_TOKEN:job.token,SLATE_RESULT_PATH:job.receipt},stdio:["ignore",out,err]
      });
    } catch(error) {st.error=String(error);if(out!==undefined)fs.closeSync(out);if(err!==undefined)fs.closeSync(err);save();return;}
    await new Promise(resolve=>{
      child.once("spawn",()=>{st.started=true;st.pid=child.pid;save();timer=setTimeout(()=>{st.timedOut=true;child.kill("SIGKILL");save();},spec.timeout*1000);});
      child.once("error",error=>{st.error=String(error);save();});
      child.once("close",(code,signal)=>{if(timer)clearTimeout(timer);st.closed=true;st.code=code;st.signal=signal;fs.closeSync(out);fs.closeSync(err);save();resolve();});
    });
  }
  let cursor=0;
  await Promise.all(Array.from({length:Math.min(spec.parallel,spec.jobs.length)},async()=>{while(cursor<spec.jobs.length){const job=spec.jobs[cursor++];await launch(job);}}));
  save();
}
main().catch(error=>{console.error(error.stack);process.exitCode=1;});
