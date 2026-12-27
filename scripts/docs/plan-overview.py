"""Rewrites the table 'Progress by area' of the plan from the states in AREAS.md."""
import re,sys
docs=sys.argv[1];a=open(docs+'/v0.20/AREAS.md').read();p=docs+'/V0.20.0-WORLD-SURVIVAL-OVERHAUL-PLAN.md';m=open(p).read()
for sec in re.split(r"\n## ",a)[1:]:
    title=sec.split("\n")[0];anchor=title.lower().replace(" ","-");state=re.search(r"\*\*State: ([^*]+)\*\*",sec).group(1)
    rows=[l.strip("| ").rsplit(" | ",1) for l in sec.split("\n") if l.startswith("|") and not l.startswith("| ---") and not l.startswith("| Change")]
    done=sum(r[-1].startswith("done") for r in rows);left=next((r[0] for r in rows if not r[-1].startswith(("done","put off"))),"–")
    new="| [%s](v0.20/AREAS.md#%s) | %s, %d of %d lines done | %s |"%(title,anchor,state,done,len(rows),left)
    m,n=re.subn(r"\| \[%s\]\([^)]*\) \| [^|]* \| [^|]* \|"%re.escape(title),lambda _:new,m);print(title,done,len(rows),'' if n==1 else 'NOT FOUND')
open(p,'w').write(m)
