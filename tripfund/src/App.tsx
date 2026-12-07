import {useState,ReactNode} from 'react'
import {useLiveQuery} from 'dexie-react-hooks'
import {db,logAct,Trip,Member,Contribution,Expense} from './db'
import {toPaise,inr,equal,summarize,today,fmtDate} from './calc'
import {buildPdf} from './pdf'
import {exportBackup,importBackup,saveBlob,shareBlob} from './backup'

const inp='w-full rounded-xl border border-slate-300 bg-white px-3 py-3 text-base'
const btn='rounded-xl bg-teal-700 px-4 py-3 font-semibold text-white active:bg-teal-800 disabled:opacity-40'
const btn2='rounded-xl border border-slate-300 bg-white px-4 py-3 font-semibold text-slate-700 active:bg-slate-100'
const card='rounded-2xl bg-white p-4 shadow-sm'
type Tab='home'|'expenses'|'members'|'reports'|'settings'
type Sh=null|{k:'exp';e?:Expense}|{k:'dep';m?:number}|{k:'mem'}
const L=({l,children}:{l:string;children:ReactNode})=><label className="block"><span className="mb-1 block text-sm font-medium text-slate-600">{l}</span>{children}</label>
function Sheet({title,onClose,children}:{title:string;onClose:()=>void;children:ReactNode}){
 return <div className="fixed inset-0 z-50 flex items-end bg-black/50"><div className="max-h-[94vh] w-full space-y-3 overflow-y-auto rounded-t-3xl bg-slate-50 p-4 pb-8">
 <div className="flex items-center justify-between"><h2 className="text-xl font-bold">{title}</h2><button onClick={onClose} className="px-3 text-3xl leading-none" aria-label="Close">×</button></div>{children}</div></div>}

export default function App(){
 const active=useLiveQuery(async()=>(await db.meta.get('active'))?.value??null,[],undefined)
 const trip=useLiveQuery(async()=>active?((await db.trips.get(active))??null):null,[active],undefined)
 const ms=useLiveQuery(()=>active?db.members.where('tripId').equals(active).toArray():[],[active],[] as Member[])
 const cs=useLiveQuery(()=>active?db.contributions.where('tripId').equals(active).toArray():[],[active],[] as Contribution[])
 const es=useLiveQuery(()=>active?db.expenses.where('tripId').equals(active).toArray():[],[active],[] as Expense[])
 const logs=useLiveQuery(()=>active?db.logs.where('tripId').equals(active).reverse().limit(40).toArray():[],[active],[])
 const trips=useLiveQuery(()=>db.trips.toArray(),[],[] as Trip[])
 const [tab,setTab]=useState<Tab>('home');const [sh,setSh]=useState<Sh>(null);const [creating,setCreating]=useState(false)
 if(trip===undefined||active===undefined)return null
 if(!trip||creating)return <CreateTrip onDone={()=>{setCreating(false);setTab('home')}} onCancel={trip?()=>setCreating(false):undefined}/>
 const S=summarize(ms,cs,es);const nm=(id:number)=>ms.find(m=>m.id===id)?.name??'?'
 const tabs:[Tab,string,string][]=[['home','🏠','Home'],['expenses','🧾','Expenses'],['members','👥','Members'],['reports','📄','Reports'],['settings','⚙️','Settings']]
 return <div className="mx-auto min-h-screen max-w-md pb-28 text-slate-800">
  <main className="space-y-4 p-4 pt-[max(1rem,env(safe-area-inset-top))]">
  {tab==='home'&&<Home t={trip} S={S} cs={cs} es={es} nm={nm}/>}
  {tab==='expenses'&&<Expenses es={es} nm={nm} t={trip} onEdit={e=>setSh({k:'exp',e})}/>}
  {tab==='members'&&<Members t={trip} S={S} cs={cs} es={es} nm={nm} onDep={m=>setSh({k:'dep',m})} onAdd={()=>setSh({k:'mem'})}/>}
  {tab==='reports'&&<Reports t={trip} ms={ms} cs={cs} es={es} S={S} logs={logs}/>}
  {tab==='settings'&&<Settings t={trip} trips={trips} onNew={()=>setCreating(true)}/>}
  </main>
  <button onClick={()=>setSh({k:'exp'})} className="fixed bottom-24 right-4 z-30 rounded-full bg-amber-500 px-5 py-4 text-lg font-bold text-white shadow-lg active:bg-amber-600" style={{marginBottom:'env(safe-area-inset-bottom)'}}>＋ Expense</button>
  <nav className="fixed inset-x-0 bottom-0 z-40 border-t bg-white pb-[env(safe-area-inset-bottom)]"><div className="mx-auto flex max-w-md">
  {tabs.map(([k,i,l])=><button key={k} onClick={()=>setTab(k)} className={`flex-1 py-2 text-xs ${tab===k?'font-bold text-teal-700':'text-slate-500'}`}><div className="text-xl">{i}</div>{l}</button>)}</div></nav>
  {sh?.k==='exp'&&<ExpenseForm t={trip} ms={ms} cs={cs} es={es} edit={sh.e} onClose={()=>setSh(null)}/>}
  {sh?.k==='dep'&&<DepositForm t={trip} ms={ms} m={sh.m} onClose={()=>setSh(null)}/>}
  {sh?.k==='mem'&&<MemberForm t={trip} onClose={()=>setSh(null)}/>}
 </div>}

type SM=ReturnType<typeof summarize>
function Home({t,S,cs,es,nm}:{t:Trip;S:SM;cs:Contribution[];es:Expense[];nm:(i:number)=>string}){
 const act=[...es.map(e=>({d:e.date,k:e.id!+0.5,x:`🧾 ${e.title}`,a:-e.paise})),...cs.map(c=>({d:c.date,k:c.id!,x:`💰 ${nm(c.memberId)} ${c.kind==='initial'?'initial':'deposit'}`,a:c.paise}))].sort((a,b)=>b.d.localeCompare(a.d)||b.k-a.k).slice(0,8)
 const cards:[string,number][]=[['Initial',S.T.ini],['Additional',S.T.add],['Collected',S.T.coll],['Expenses',S.T.exp]]
 return <>
 <div className="rounded-3xl bg-gradient-to-br from-teal-700 to-teal-900 p-5 text-white"><h1 className="text-2xl font-bold">{t.name}</h1>
  <p className="text-sm opacity-80">{fmtDate(t.start)} – {fmtDate(t.end)} · {S.rows.length} members</p>
  <p className="mt-4 text-sm opacity-80">Remaining group fund</p><p className="text-4xl font-bold">{inr(S.T.bal)}</p></div>
 <div className="grid grid-cols-2 gap-3">{cards.map(([l,v])=><div key={l} className={card}><p className="text-xs text-slate-500">Total {l.toLowerCase()}</p><p className="text-lg font-bold">{inr(v)}</p></div>)}</div>
 <h2 className="font-bold">Member balances</h2>
 {S.rows.map(r=><div key={r.m.id} className={card}><div className="flex justify-between"><b>{r.m.name}</b><b className={r.bal<0?'text-red-600':'text-teal-700'}>{inr(r.bal)}</b></div>
  <p className="text-xs text-slate-500">Paid in {inr(r.contrib)} · Share used {inr(r.share)}</p></div>)}
 <h2 className="font-bold">Recent activity</h2>
 <div className={card+' divide-y'}>{act.length?act.map((a,i)=><div key={i} className="flex justify-between py-2 text-sm"><span>{a.x}<br/><span className="text-xs text-slate-400">{fmtDate(a.d)}</span></span><b className={a.a<0?'text-slate-700':'text-teal-700'}>{a.a<0?'':'+'}{inr(a.a)}</b></div>):<p className="text-sm text-slate-500">Nothing yet. Tap ＋ Expense to start.</p>}</div></>}

function Expenses({t,es,nm,onEdit}:{t:Trip;es:Expense[];nm:(i:number)=>string;onEdit:(e:Expense)=>void}){
 const [q,setQ]=useState(''),[d,setD]=useState(''),[open,setOpen]=useState<number|null>(null)
 const list=es.filter(e=>e.title.toLowerCase().includes(q.toLowerCase())&&(!d||e.date===d))
 const days=[...new Set(list.map(e=>e.date))].sort().reverse()
 const del=async(e:Expense)=>{if(confirm(`Delete "${e.title}" (${inr(e.paise)})? Balances will be recalculated.`)){await db.expenses.delete(e.id!);await logAct(t.id!,`Deleted expense "${e.title}" ${inr(e.paise)}`)}}
 return <><h1 className="text-2xl font-bold">Expenses</h1>
 <div className="flex gap-2"><input className={inp} placeholder="Search title…" value={q} onChange={e=>setQ(e.target.value)}/><input type="date" className={inp+' !w-auto'} value={d} onChange={e=>setD(e.target.value)}/></div>
 {!days.length&&<p className="text-slate-500">No expenses found.</p>}
 {days.map(day=>{const l=list.filter(e=>e.date===day).sort((a,b)=>(a.time||'').localeCompare(b.time||'')||a.id!-b.id!)
  return <section key={day} className="space-y-2"><h2 className="font-bold text-slate-600">{fmtDate(day)}</h2>
  {l.map(e=><div key={e.id} className={card}><button className="w-full text-left" onClick={()=>setOpen(open===e.id?null:e.id!)}>
   <div className="flex justify-between"><b>{e.title}</b><b>{inr(e.paise)}</b></div><p className="text-xs text-slate-500">Paid by {nm(e.paidBy)} · {e.shares.length} participant{e.shares.length>1?'s':''}{e.time?` · ${e.time}`:''}</p></button>
   {open===e.id&&<div className="mt-3 space-y-1 border-t pt-3 text-sm"><p><b>Participants & shares:</b></p>{e.shares.map(s=><p key={s.memberId} className="flex justify-between"><span>{nm(s.memberId)}</span><span>{inr(s.paise)}</span></p>)}
    {e.note&&<p className="pt-1"><b>Note:</b> {e.note}</p>}<div className="flex gap-2 pt-2"><button className={btn2+' flex-1'} onClick={()=>onEdit(e)}>Edit</button><button className={btn2+' flex-1 !text-red-600'} onClick={()=>del(e)}>Delete</button></div></div>}</div>)}
  <p className="text-right text-sm font-bold">Day total: {inr(l.reduce((a,e)=>a+e.paise,0))}</p></section>})}</>}

function Members({t,S,cs,es,nm,onDep,onAdd}:{t:Trip;S:SM;cs:Contribution[];es:Expense[];nm:(i:number)=>string;onDep:(m:number)=>void;onAdd:()=>void}){
 const delC=async(c:Contribution)=>{if(confirm(`Delete ${inr(c.paise)} contribution by ${nm(c.memberId)}?`)){await db.contributions.delete(c.id!);await logAct(t.id!,`Deleted ${c.kind} contribution ${inr(c.paise)} (${nm(c.memberId)})`)}}
 const delM=async(m:Member)=>{if(confirm(`Remove ${m.name}?`)){await db.contributions.where('memberId').equals(m.id!).delete();await db.members.delete(m.id!);await logAct(t.id!,`Removed member ${m.name}`)}}
 const used=(id:number)=>es.some(e=>e.paidBy===id||e.shares.some(s=>s.memberId===id))
 return <><div className="flex items-center justify-between"><h1 className="text-2xl font-bold">Members</h1><button className={btn} onClick={onAdd}>＋ Add</button></div>
 {S.rows.map(r=><div key={r.m.id} className={card}><div className="flex justify-between"><b>{r.m.name}{r.m.organizer&&' (organizer)'}</b><b className={r.bal<0?'text-red-600':'text-teal-700'}>{inr(r.bal)}</b></div>
  <p className="text-xs text-slate-500">Initial {inr(r.ini)} · Additional {inr(r.add)} · Share {inr(r.share)}</p>
  <div className="mt-2 flex gap-2"><button className={btn2+' flex-1'} onClick={()=>onDep(r.m.id!)}>＋ Deposit</button>{!r.m.organizer&&!used(r.m.id!)&&<button className={btn2+' !text-red-600'} onClick={()=>delM(r.m)}>Remove</button>}</div></div>)}
 <h2 className="font-bold">Contributions</h2><div className={card+' divide-y'}>{[...cs].sort((a,b)=>b.date.localeCompare(a.date)||b.id!-a.id!).map(c=><div key={c.id} className="flex items-center justify-between py-2 text-sm">
  <span>{nm(c.memberId)} · {c.kind}<br/><span className="text-xs text-slate-400">{fmtDate(c.date)}{c.note&&` · ${c.note}`}</span></span><span className="flex items-center gap-3"><b>{inr(c.paise)}</b><button onClick={()=>delC(c)} aria-label="Delete">🗑️</button></span></div>)}</div></>}

function Reports({t,ms,cs,es,S,logs}:{t:Trip;ms:Member[];cs:Contribution[];es:Expense[];S:SM;logs:{id?:number;ts:number;text:string}[]}){
 const [msg,setMsg]=useState('');const name=`${t.name.replace(/[^\w]+/g,'_')}_report.pdf`
 const blob=()=>buildPdf(t,ms,cs,es).output('blob') as Blob
 const share=async()=>{try{if(!(await shareBlob(blob(),name,'application/pdf'))){saveBlob(blob(),name);setMsg('Sharing not supported here — PDF downloaded instead.')}}catch(e:any){if(e?.name!=='AbortError')setMsg(String(e))}}
 return <><h1 className="text-2xl font-bold">Reports</h1>
 <div className={card+' space-y-1 text-sm'}>{([['Total collected',S.T.coll],['Total expense shares',S.T.shares],['Remaining balances',S.T.bal]] as [string,number][]).map(([l,v])=><p key={l} className="flex justify-between"><span>{l}</span><b>{inr(v)}</b></p>)}
  <p className={S.consistent?'text-teal-700':'font-bold text-red-600'}>{S.consistent?'✓ Collected = shares + balances':'⚠ Totals do not reconcile'}</p></div>
 <button className={btn+' w-full'} onClick={()=>saveBlob(blob(),name)}>⬇ Download PDF report</button>
 <button className={btn2+' w-full'} onClick={share}>📤 Share PDF (WhatsApp etc.)</button>{msg&&<p className="text-sm text-slate-600">{msg}</p>}
 <h2 className="font-bold">Transaction history</h2><div className={card+' divide-y text-sm'}>{logs.map(l=><p key={l.id} className="py-2">{l.text}<br/><span className="text-xs text-slate-400">{new Date(l.ts).toLocaleString('en-IN')}</span></p>)}</div></>}

function Settings({t,trips,onNew}:{t:Trip;trips:Trip[];onNew:()=>void}){
 const [msg,setMsg]=useState('')
 const slug=t.name.replace(/[^\w]+/g,'_')
 const exp=async()=>saveBlob(await exportBackup(t.id!),`${slug}_backup.json`)
 const shr=async()=>{try{await shareBlob(await exportBackup(t.id!),`${slug}_backup.json`,'application/json')||setMsg('Sharing not supported — use Save backup.')}catch{}}
 const imp=async(f?:File)=>{if(!f)return;try{await importBackup(await f.text());setMsg('Backup restored as a new trip and opened.')}catch(e:any){setMsg('Restore failed: '+e.message)}}
 const del=async()=>{if(prompt(`This permanently deletes "${t.name}" and all its records from this phone. Export a backup first!\nType DELETE to confirm.`)!=='DELETE')return
  await db.transaction('rw',[db.trips,db.members,db.contributions,db.expenses,db.logs,db.meta],async()=>{for(const tb of [db.members,db.contributions,db.expenses,db.logs])await tb.where('tripId').equals(t.id!).delete();await db.trips.delete(t.id!)
  const o=(await db.trips.toArray())[0];await db.meta.put({key:'active',value:o?.id??null})})}
 return <><h1 className="text-2xl font-bold">Settings</h1>
 <div className={card+' space-y-2'}><h2 className="font-bold">Backup & restore</h2><button className={btn+' w-full'} onClick={exp}>💾 Save backup (JSON)</button><button className={btn2+' w-full'} onClick={shr}>📤 Share backup</button>
  <label className={btn2+' block w-full text-center'}>📂 Restore / import backup<input type="file" accept=".json,application/json" className="hidden" onChange={e=>{imp(e.target.files?.[0]);e.target.value=''}}/></label>{msg&&<p className="text-sm">{msg}</p>}
  <p className="text-xs text-slate-500">Restoring adds the backup as a separate trip; nothing is overwritten. Take a backup regularly and keep a copy outside the phone.</p></div>
 <div className={card+' space-y-2'}><h2 className="font-bold">Trips</h2>{trips.map(x=><button key={x.id} className={`${btn2} w-full text-left ${x.id===t.id?'!border-teal-600':''}`} onClick={()=>db.meta.put({key:'active',value:x.id})}>{x.id===t.id?'✓ ':''}{x.name}</button>)}
  <button className={btn+' w-full'} onClick={onNew}>＋ New trip</button><button className={btn2+' w-full !text-red-600'} onClick={del}>Delete this trip…</button></div>
 <div className={card+' text-xs text-slate-500'}>Data is stored only on this device (IndexedDB). Clearing browser/app data deletes it — back up first. TripFund v1.0</div></>}

function CreateTrip({onDone,onCancel}:{onDone:()=>void;onCancel?:()=>void}){
 const [name,setName]=useState(''),[start,setStart]=useState(today()),[end,setEnd]=useState(today())
 const [rows,setRows]=useState([{n:'Organizer',a:''},{n:'',a:''}])
 const up=(i:number,k:'n'|'a',v:string)=>setRows(rows.map((r,j)=>j===i?{...r,[k]:v}:r))
 const am=rows.map(r=>r.a.trim()===''?0:toPaise(r.a));const ok=name.trim()&&end>=start&&rows.every((r,i)=>r.n.trim()||(i>0&&!r.a))&&!am.some(isNaN)&&rows[0].n.trim()
 const save=async()=>{const rs=rows.map((r,i)=>({...r,p:am[i]})).filter(r=>r.n.trim())
  await db.transaction('rw',[db.trips,db.members,db.contributions,db.logs,db.meta],async()=>{const tid=await db.trips.add({name:name.trim(),start,end,created:Date.now()})
   for(const [i,r] of rs.entries()){const mid=await db.members.add({tripId:tid,name:r.n.trim(),organizer:i===0});if(r.p>0)await db.contributions.add({tripId:tid,memberId:mid,paise:r.p,date:today(),note:'Initial contribution',kind:'initial'})}
   await logAct(tid,`Trip "${name.trim()}" created with ${rs.length} members`);await db.meta.put({key:'active',value:tid})});onDone()}
 return <div className="mx-auto max-w-md space-y-3 p-4"><h1 className="text-3xl font-bold text-teal-800">{onCancel?'New trip':'Welcome to TripFund'}</h1><p className="text-sm text-slate-500">Set up your trip. Everything is stored on this phone.</p>
 <L l="Trip name"><input className={inp} value={name} onChange={e=>setName(e.target.value)} placeholder="Goa 2026"/></L>
 <div className="grid grid-cols-2 gap-2"><L l="Start"><input type="date" className={inp} value={start} onChange={e=>setStart(e.target.value)}/></L><L l="End"><input type="date" className={inp} value={end} min={start} onChange={e=>setEnd(e.target.value)}/></L></div>
 <h2 className="font-bold">Members & initial contributions (₹)</h2>
 {rows.map((r,i)=><div key={i} className="flex gap-2"><input className={inp} placeholder={i?'Member name':'Your name'} value={r.n} onChange={e=>up(i,'n',e.target.value)}/><input className={inp+' !w-28'} inputMode="decimal" placeholder="₹" value={r.a} onChange={e=>up(i,'a',e.target.value)}/></div>)}
 <button className={btn2+' w-full'} onClick={()=>setRows([...rows,{n:'',a:''}])}>＋ Add member</button>
 <button className={btn+' w-full'} disabled={!ok} onClick={save}>Create trip</button>{onCancel&&<button className={btn2+' w-full'} onClick={onCancel}>Cancel</button>}</div>}

function DepositForm({t,ms,m,onClose}:{t:Trip;ms:Member[];m?:number;onClose:()=>void}){
 const [mid,setMid]=useState(m??ms[0]?.id!),[a,setA]=useState(''),[d,setD]=useState(today()),[n,setN]=useState('');const p=toPaise(a)
 const save=async()=>{await db.contributions.add({tripId:t.id!,memberId:mid,paise:p,date:d,note:n,kind:'additional'});await logAct(t.id!,`Deposit ${inr(p)} by ${ms.find(x=>x.id===mid)?.name}`);onClose()}
 return <Sheet title="Add deposit" onClose={onClose}><L l="Member"><select className={inp} value={mid} onChange={e=>setMid(+e.target.value)}>{ms.map(x=><option key={x.id} value={x.id}>{x.name}</option>)}</select></L>
 <L l="Amount (₹)"><input className={inp} inputMode="decimal" autoFocus value={a} onChange={e=>setA(e.target.value)}/></L><L l="Date"><input type="date" className={inp} value={d} onChange={e=>setD(e.target.value)}/></L><L l="Note (optional)"><input className={inp} value={n} onChange={e=>setN(e.target.value)}/></L>
 <button className={btn+' w-full'} disabled={!(p>0)} onClick={save}>Save deposit</button></Sheet>}

function MemberForm({t,onClose}:{t:Trip;onClose:()=>void}){
 const [n,setN]=useState(''),[a,setA]=useState('');const p=a.trim()?toPaise(a):0
 const save=async()=>{const id=await db.members.add({tripId:t.id!,name:n.trim(),organizer:false});if(p>0)await db.contributions.add({tripId:t.id!,memberId:id,paise:p,date:today(),note:'Initial contribution',kind:'initial'});await logAct(t.id!,`Added member ${n.trim()}`);onClose()}
 return <Sheet title="Add member" onClose={onClose}><L l="Name"><input className={inp} autoFocus value={n} onChange={e=>setN(e.target.value)}/></L><L l="Initial contribution (₹)"><input className={inp} inputMode="decimal" value={a} onChange={e=>setA(e.target.value)}/></L>
 <button className={btn+' w-full'} disabled={!n.trim()||isNaN(p)} onClick={save}>Add member</button></Sheet>}

function ExpenseForm({t,ms,cs,es,edit,onClose}:{t:Trip;ms:Member[];cs:Contribution[];es:Expense[];edit?:Expense;onClose:()=>void}){
 const [title,setTitle]=useState(edit?.title??''),[amt,setAmt]=useState(edit?String(edit.paise/100):''),[date,setDate]=useState(edit?.date??today()),[time,setTime]=useState(edit?.time??''),[note,setNote]=useState(edit?.note??'')
 const [paidBy,setPaidBy]=useState(edit?.paidBy??ms.find(m=>m.organizer)?.id??ms[0]?.id!)
 const [sel,setSel]=useState<number[]>(edit?edit.shares.map(s=>s.memberId):ms.map(m=>m.id!))
 const [split,setSplit]=useState<'equal'|'custom'>(edit?.split??'equal')
 const [cust,setCust]=useState<Record<number,string>>(edit?.split==='custom'?Object.fromEntries(edit.shares.map(s=>[s.memberId,String(s.paise/100)])):{})
 const total=toPaise(amt),ok=!isNaN(total)&&total>0,ids=ms.map(m=>m.id!).filter(i=>sel.includes(i))
 const shares=ok?(split==='equal'?equal(total,ids):ids.map(i=>({memberId:i,paise:cust[i]?.trim()?toPaise(cust[i]):0}))):[]
 const sumS=shares.reduce((a,s)=>a+(isNaN(s.paise)?0:s.paise),0),bad=shares.some(s=>isNaN(s.paise))
 const valid=ok&&title.trim()&&ids.length>0&&!bad&&sumS===total
 const base=summarize(ms,cs,es.filter(e=>e.id!==edit?.id))
 const neg=shares.filter(s=>base.rows.find(r=>r.m.id===s.memberId)!.bal-s.paise<0).map(s=>ms.find(m=>m.id===s.memberId)!.name)
 const nm=(id:number)=>ms.find(m=>m.id===id)!.name
 const toggle=(i:number)=>setSel(sel.includes(i)?sel.filter(x=>x!==i):[...sel,i])
 const goCustom=()=>{if(split!=='custom'){if(ok)setCust(Object.fromEntries(equal(total,ids).map(s=>[s.memberId,String(s.paise/100)])));setSplit('custom')}}
 const save=async()=>{const rec={tripId:t.id!,title:title.trim(),paise:total,date,time,note,paidBy,shares,split}
  if(edit){await db.expenses.put({...rec,id:edit.id});await logAct(t.id!,`Edited expense "${rec.title}" ${inr(total)}${neg.length?' (negative-balance override)':''}`)}
  else{await db.expenses.add(rec);await logAct(t.id!,`Added expense "${rec.title}" ${inr(total)}${neg.length?' (negative-balance override)':''}`)};onClose()}
 return <Sheet title={edit?'Edit expense':'Add expense'} onClose={onClose}>
 <L l="Amount (₹)"><input className={inp+' !text-3xl font-bold'} inputMode="decimal" autoFocus={!edit} placeholder="0" value={amt} onChange={e=>setAmt(e.target.value)}/></L>
 <L l="Title"><input className={inp} value={title} onChange={e=>setTitle(e.target.value)} placeholder="Lunch"/></L>
 <div className="grid grid-cols-2 gap-2"><L l="Date"><input type="date" className={inp} value={date} onChange={e=>setDate(e.target.value)}/></L><L l="Time (optional)"><input type="time" className={inp} value={time} onChange={e=>setTime(e.target.value)}/></L></div>
 <L l="Paid by"><select className={inp} value={paidBy} onChange={e=>setPaidBy(+e.target.value)}>{ms.map(m=><option key={m.id} value={m.id}>{m.name}</option>)}</select></L>
 <div><span className="mb-1 block text-sm font-medium text-slate-600">Participants</span><div className="flex flex-wrap gap-2">{ms.map(m=><button key={m.id} onClick={()=>toggle(m.id!)} className={`rounded-full px-4 py-2 text-sm font-semibold ${sel.includes(m.id!)?'bg-teal-700 text-white':'bg-white text-slate-600 border'}`}>{m.name}</button>)}</div>
  <button className="mt-2 text-sm text-teal-700 underline" onClick={()=>setSel(sel.length===ms.length?[]:ms.map(m=>m.id!))}>{sel.length===ms.length?'Clear all':'Select all'}</button></div>
 <div className="flex gap-2">{(['equal','custom'] as const).map(k=><button key={k} onClick={()=>k==='custom'?goCustom():setSplit('equal')} className={`flex-1 rounded-xl py-3 font-semibold ${split===k?'bg-teal-700 text-white':'border bg-white'}`}>{k==='equal'?'Equal split':'Custom split'}</button>)}</div>
 {ok&&ids.length>0&&<div className={card+' space-y-2 text-sm'}>{shares.map(s=><div key={s.memberId} className="flex items-center justify-between gap-2"><span>{nm(s.memberId)}</span>
  {split==='equal'?<b>{inr(s.paise)}</b>:<input className={inp+' !w-28 !py-2 text-right'} inputMode="decimal" value={cust[s.memberId]??''} onChange={e=>setCust({...cust,[s.memberId]:e.target.value})}/>}</div>)}
  {split==='equal'&&total%ids.length!==0&&<p className="text-xs text-slate-500">Total doesn't divide evenly; the extra {total%ids.length} paise is spread 1 paise each to the first participants.</p>}
  {split==='custom'&&<p className={sumS===total&&!bad?'text-teal-700':'font-bold text-red-600'}>{bad?'Invalid amount':sumS===total?'Shares match total ✓':`Shares ${inr(sumS)} · ${sumS>total?'over':'remaining'} ${inr(Math.abs(total-sumS))}`}</p>}</div>}
 {neg.length>0&&<div className="rounded-xl border border-red-300 bg-red-50 p-3 text-sm text-red-700">⚠ This would make the balance negative for: <b>{neg.join(', ')}</b>. You can still save as an administrator override.</div>}
 <L l="Note (optional)"><textarea className={inp} rows={2} value={note} onChange={e=>setNote(e.target.value)}/></L>
 <button className={btn+' w-full '+(neg.length?'!bg-red-600':'')} disabled={!valid} onClick={save}>{neg.length?'Override & save':'Save expense'}</button></Sheet>}
