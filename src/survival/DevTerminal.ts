import {terminalAccessAllowed,terminalSuggestions,type TerminalCommandOptions,type TerminalSession,type TerminalSuggestion} from './terminalSuggestions';

type Command=TerminalCommandOptions & {name:string;help:string;run:(args:string[])=>string|void|Promise<string|void>};
/** Czech wording of the command list. Command names and values stay the same in both languages. */
const COMMAND_HELP_CS:Readonly<Record<string,string>>={
  help:'[příkaz] · seznam příkazů a co který vyžaduje',clear:'Vyčistí konzoli',history:'Dříve zadané příkazy',
  testmode:'on | off | status · létání, nesmrtelnost, nekonečná výdrž, čas, počasí, přesun',fly:'on | off · létání: WASD, mezerník nahoru, dřep dolů, Shift rychleji',god:'on | off · bez zranění, hladu a žízně',craft:'on | off · všechny recepty odemčené, výroba a stavění zdarma a hned',stamina:'on | off · nekonečná výdrž',noclip:'Přepne létání',heal:'Doplní všechny hodnoty',
  time:'0–24 | dawn | day | noon | evening | sunset | night',timespeed:'0–200 · 1 je běžná rychlost, 0 zastaví den',day:'Nastaví den',night:'Nastaví noc',weather:'clear | rain | fog | storm | snow',ship:'call | dock | leave | status · nákladní loď: zavolá ji, hned ji přistaví, pošle pryč, řekne stav',winter:'begin | light | heavy | covered | frozen | melting | normal · fáze sněhu a ledu',music:'calm | coast | night | winter | below | danger | off · pustí hudbu dané nálady',combatlog:'[1–60] · poslední zásahy, tvoje i cizí',kill:'Ukončí tento život, batoh zůstane na místě',perf:'0 | 1 | 2 | 3 · nic, FPS, malý panel, telemetrie','clear.drops':'Odstraní všechno, co leží na zemi',hud:'on | off | 1 | 0 · skryje vše nakreslené přes svět',seed:'Semínko tohoto světa',
  teleport:'spawn | <biom> | <místo> · názvy vypíše places',tp:'spawn | <biom> | <místo> · zkratka teleport',places:'Místa a biomy, kam se dá přesunout',
  give:'<předmět> [1–1000] | resources | buildkit',spawn:'<stanice> · postaví stanici před tebe',camdebug:'on | off · údaje o kameře',fov:'60–100 · zorné pole',join:'island | test · testovací světy','join.island':'Vývojový ostrov','join.test':'Dočasný testovací svět',status:'Verze a stav relace',worldart:'sites | enable | disable | stats | go · náhled výtvarných ukázek',save:'Uloží svět',load:'Načte poslední uložený svět',
};
export class DevTerminal {
  private commands=new Map<string,Command>();
  readonly root=document.createElement('section');
  private input=document.createElement('input');
  private log=document.createElement('div');
  private panel=document.createElement('div');
  private heading=document.createElement('h3');
  private executeButton=document.createElement('button');
  private closeButton=document.createElement('button');
  private history:string[]=[];
  private historyIndex=0;
  private historyDraft='';
  private suggestions:TerminalSuggestion[]=[];
  private selected=0;
  private busy=false;
  constructor(parent:HTMLElement,private onToggle:(open:boolean,restore:boolean)=>void,private session:()=>TerminalSession=()=>({testing:false,saveLocked:false}),private language:()=>string=()=> 'en'){
    this.root.className='dev-terminal';this.root.hidden=true;
    this.root.setAttribute('role','dialog');this.root.setAttribute('aria-label','Tideland Developer Console');
    this.heading.textContent='TIDELAND · CONSOLE / F1';
    this.log.className='dev-terminal-log';this.log.setAttribute('role','log');this.log.setAttribute('aria-live','polite');
    this.panel.className='dev-terminal-suggestions';this.panel.hidden=true;this.panel.setAttribute('role','listbox');this.panel.id='tideland-console-suggestions';
    const form=document.createElement('form');form.className='dev-terminal-input';
    this.input.placeholder='help';this.input.autocomplete='off';this.input.spellcheck=false;this.input.setAttribute('aria-label','Command');this.input.setAttribute('aria-autocomplete','list');this.input.setAttribute('aria-controls',this.panel.id);
    this.executeButton.type='submit';this.executeButton.textContent='EXECUTE';form.append(this.input,this.executeButton);
    const hint=document.createElement('small');hint.className='dev-terminal-hint';hint.textContent='↑ ↓ · TAB autocomplete · ENTER execute · ESC';
    this.closeButton.type='button';this.closeButton.className='dev-terminal-close';this.closeButton.addEventListener('click',()=>this.close());
    const header=document.createElement('header');header.append(this.heading,this.closeButton);
    // Every key pressed inside the console belongs to it, whichever part has focus.
    this.root.addEventListener('keydown',e=>{if(e.target===this.input)return;if(e.key==='Escape'||e.code==='F1'){e.preventDefault();e.stopPropagation();this.close();}});
    // Using the menu behind the console means the player is done with it.
    window.addEventListener('pointerdown',e=>{if(this.isOpen&&e.target instanceof Node&&!this.root.contains(e.target))this.close(false);},true);
    this.root.append(header,this.log,this.panel,form,hint);parent.append(this.root);
    this.register('help','[command] · list commands and what each one needs',args=>this.help(args[0]?.toLowerCase()),{suggest:(_args,index)=>index===0?[...this.commands.keys()]:[]});
    this.register('clear','Clear console',()=>{this.log.replaceChildren();});
    this.register('history','Command history',()=>this.history.join('\n'));
    this.input.addEventListener('input',()=>{this.historyIndex=this.history.length;this.refreshSuggestions();});
    form.addEventListener('submit',e=>{e.preventDefault();void this.submit();});
    this.input.addEventListener('keydown',e=>{
      e.stopPropagation();
      if(e.code==='F1'||e.code==='F10'||e.code==='Backquote'){e.preventDefault();this.close();return;}
      if(e.key==='Escape'){e.preventDefault();if(this.suggestions.length)this.dismissSuggestions();else this.close();return;}
      if(e.key==='Tab'&&this.suggestions.length){e.preventDefault();this.complete(this.selected);return;}
      if(e.key==='ArrowUp'||e.key==='ArrowDown'){
        e.preventDefault();const delta=e.key==='ArrowUp'?-1:1;
        if(this.suggestions.length){this.selected=(this.selected+delta+this.suggestions.length)%this.suggestions.length;this.renderSuggestions();}
        else{if(this.historyIndex===this.history.length)this.historyDraft=this.input.value;this.historyIndex=Math.max(0,Math.min(this.history.length,this.historyIndex+delta));this.input.value=this.historyIndex===this.history.length?this.historyDraft:this.history[this.historyIndex]??'';}
      }
    });
  }
  /** Ready commands first, then those waiting for test mode, so the list doubles as the permission overview. */
  private help(name?:string):string{
    const cs=this.language()==='cs',session=this.session(),line=(c:Command)=>`  ${c.name}  ${(cs&&COMMAND_HELP_CS[c.name])||c.help}`,all=[...this.commands.values()].sort((a,b)=>a.name.localeCompare(b.name));
    if(name){const c=this.commands.get(name);if(!c)throw Error(cs?'Neznámý příkaz. Napiš help.':'Unknown command. Type help.');const values=c.suggest?.([],0)??[];return `${line(c).trim()}\n${terminalAccessAllowed(c.access,session)?(cs?'Teď je povolený.':'Allowed now.'):(cs?'Vyžaduje testmode on.':'Needs testmode on.')}${values.length?`\n${cs?'Hodnoty':'Values'}: ${values.slice(0,40).join(', ')}`:''}`;}
    const open=all.filter(c=>terminalAccessAllowed(c.access,session)),locked=all.filter(c=>!terminalAccessAllowed(c.access,session));
    return [cs?'POVOLENÉ TEĎ':'ALLOWED NOW',...open.map(line),...(locked.length?['',cs?'VYŽADUJÍ TESTOVACÍ REŽIM · testmode on':'NEED TEST MODE · testmode on',...locked.map(line)]:[])].join('\n');
  }
  register(name:string,help:string,run:Command['run'],options:TerminalCommandOptions={}){this.commands.set(name,{name,help,run,...options});}
  private refreshSuggestions(){this.selected=0;this.suggestions=terminalSuggestions(this.input.value,[...this.commands.values()],this.session());this.renderSuggestions();}
  private dismissSuggestions(){this.suggestions=[];this.selected=0;this.renderSuggestions();}
  private renderSuggestions(){
    this.panel.replaceChildren();this.panel.hidden=!this.suggestions.length;this.input.setAttribute('aria-expanded',String(!this.panel.hidden));
    this.suggestions.forEach((suggestion,index)=>{
      const button=document.createElement('button');button.type='button';button.className='dev-terminal-option';button.setAttribute('role','option');button.setAttribute('aria-selected',String(index===this.selected));button.tabIndex=-1;
      const name=document.createElement('strong');name.textContent=suggestion.label;const description=document.createElement('span');description.textContent=suggestion.description;button.append(name,description);
      button.addEventListener('pointerdown',e=>e.preventDefault());button.addEventListener('click',()=>this.complete(index));this.panel.append(button);
      if(index===this.selected)button.scrollIntoView({block:'nearest'});
    });
  }
  private complete(index:number){const suggestion=this.suggestions[index];if(!suggestion)return;this.input.value=suggestion.value;this.input.focus();this.refreshSuggestions();}
  private write(text:string,kind:'input'|'ok'|'error'){const row=document.createElement('div');row.className='dev-terminal-'+kind;row.textContent=text;this.log.append(row);while(this.log.childElementCount>200)this.log.firstElementChild?.remove();this.log.scrollTop=this.log.scrollHeight;}
  private async submit(){const line=this.input.value.trim();if(!line||this.busy)return;this.busy=true;this.executeButton.disabled=true;if(this.history.at(-1)!==line)this.history.push(line);if(this.history.length>100)this.history.shift();this.historyIndex=this.history.length;this.historyDraft='';this.input.value='';this.dismissSuggestions();try{await this.execute(line);}finally{this.busy=false;this.executeButton.disabled=false;if(this.isOpen)this.input.focus();}}
  async execute(line:string){return this.run(line,false);}
  /** The pre-existing browser QA bridge may exercise its legacy fixture commands. Not an interactive permission grant. */
  async executeForTest(line:string){return this.run(line,true);}
  private async run(line:string,qa:boolean){
    const [name,...args]=line.trim().split(/\s+/);if(!name)return;
    const c=this.commands.get(name.toLowerCase());this.write('> '+line,'input');
    try{
      if(!c)throw Error(this.language()==='cs'?'Neznámý příkaz. Napiš help.':'Unknown command. Type help.');
      if(!terminalAccessAllowed(c.access,this.session())&&!(qa&&c.qaFixture))throw Error(this.language()==='cs'?'Tento příkaz vyžaduje testovací režim. Napiš testmode on.':'This command needs test mode. Type testmode on.');
      const result=await c.run(args);this.write(result??'OK','ok');return result;
    }catch(error){const message=error instanceof Error?error.message:String(error);this.write('[ERROR] '+message,'error');return message;}
  }
  get isOpen(){return !this.root.hidden;}
  toggle(){if(this.isOpen)this.close();else{this.root.hidden=false;this.executeButton.textContent=this.language()==='cs'?'SPUSTIT':'EXECUTE';this.closeButton.textContent=this.language()==='cs'?'ZAVŘÍT · F1':'CLOSE · F1';this.input.placeholder=this.language()==='cs'?'Zadej příkaz…':'Enter command…';this.onToggle(true,true);this.refreshSuggestions();this.input.focus();}}
  /** restore=false: another screen or a starting world takes over, so the console must not bring back the screen it was opened from. */
  close(restore=true){if(!this.isOpen)return;this.dismissSuggestions();const focused=document.activeElement;if(focused instanceof HTMLElement&&this.root.contains(focused))focused.blur();this.root.hidden=true;this.onToggle(false,restore);}
}
