export type TerminalAccess='any'|'testing'|'normal';
export interface TerminalSession {testing:boolean;saveLocked:boolean}
export interface TerminalCommandOptions {
  access?:TerminalAccess;
  qaFixture?:boolean;
  suggest?:(args:readonly string[],index:number)=>readonly string[];
}
export interface TerminalSuggestionSource extends TerminalCommandOptions {name:string;help:string}
export interface TerminalSuggestion {value:string;label:string;description:string}

export function terminalAccessAllowed(access:TerminalAccess|undefined,session:TerminalSession):boolean {
  if(access==='testing')return session.testing&&session.saveLocked;
  if(access==='normal')return !session.saveLocked;
  return true;
}

/** Prefix matching only. Parameter suggestions use the actual registered command and preceding arguments. */
export function terminalSuggestions(line:string,commands:readonly TerminalSuggestionSource[],session:TerminalSession):TerminalSuggestion[]{
  const trimmed=line.trim();
  if(!trimmed)return [];
  const allowed=commands.filter(command=>terminalAccessAllowed(command.access,session));
  const parts=trimmed.split(/\s+/),trailing=/\s$/.test(line);
  const prefix=parts[0]!.toLowerCase();
  if(parts.length===1&&!trailing)return allowed.filter(command=>command.name.toLowerCase().startsWith(prefix)).sort((a,b)=>a.name.localeCompare(b.name)).slice(0,10).map(command=>({value:command.name+' ',label:command.name,description:command.help}));
  const command=allowed.find(entry=>entry.name.toLowerCase()===prefix);
  if(!command?.suggest)return [];
  const index=trailing?parts.length-1:parts.length-2;
  const prior=parts.slice(1,1+index);
  const partial=trailing?'':parts.at(-1)!.toLowerCase();
  return [...new Set(command.suggest(prior,index))].filter(value=>value.toLowerCase().startsWith(partial)).sort((a,b)=>a.toLowerCase().localeCompare(b.toLowerCase())).slice(0,10).map(value=>({value:[command.name,...prior,value].join(' ')+' ',label:value,description:command.help}));
}
