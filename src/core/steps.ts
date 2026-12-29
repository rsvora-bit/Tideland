/** Long work in small pieces: whoever runs it decides whether the page may breathe between them. The result is the same either way. */
export type Steps<T=void>=Generator<void,T,void>;
export function runAll<T>(steps:Steps<T>):T{for(;;){const step=steps.next();if(step.done)return step.value;}}
/** Works for `slice` milliseconds at a time and lets the page answer in between. A plain message comes back sooner than a picture would. */
export async function runBreathing<T>(steps:Steps<T>,slice=16):Promise<T>{
  const line=new MessageChannel();let go=():void=>{};line.port1.onmessage=()=>go();
  try{for(;;){const until=performance.now()+slice;do{const step=steps.next();if(step.done)return step.value;}while(performance.now()<until);await new Promise<void>(resolve=>{go=resolve;line.port2.postMessage(0);});}}finally{line.port1.close();}
}
