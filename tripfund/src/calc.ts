import {Member,Contribution,Expense,Share} from './db'
/** Parse a rupee string ("1200", "12.5", "12.50") to integer paise. NaN if invalid. */
export const toPaise=(s:string)=>{const m=s.trim().match(/^(\d*)(?:\.(\d{0,2}))?$/);if(!m||(!m[1]&&!m[2]))return NaN
 return parseInt(m[1]||'0',10)*100+parseInt((m[2]||'').padEnd(2,'0'),10)}
export const num=(p:number)=>{const a=Math.abs(p),r=Math.trunc(a/100),q=a%100
 return (p<0?'-':'')+r.toLocaleString('en-IN')+(q?'.'+String(q).padStart(2,'0'):'')}
export const inr=(p:number)=>(p<0?'-':'')+'₹'+num(Math.abs(p))
export const today=()=>{const d=new Date();return `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`}
export const fmtDate=(iso:string)=>new Date(iso+'T00:00').toLocaleDateString('en-IN',{day:'numeric',month:'long',year:'numeric'})
/** Equal split in paise. Leftover paise (total mod n) go 1 each to the first participants — shown to the user, never hidden. */
export const equal=(total:number,ids:number[]):Share[]=>{const n=ids.length;if(!n)return []
 const b=Math.floor(total/n),r=total-b*n;return ids.map((memberId,i)=>({memberId,paise:b+(i<r?1:0)}))}
const sum=(a:number[])=>a.reduce((x,y)=>x+y,0)
/** All balances are derived from the transaction records — nothing is stored as a running total. */
export function summarize(ms:Member[],cs:Contribution[],es:Expense[]){
 const rows=ms.map(m=>{const ini=sum(cs.filter(c=>c.memberId===m.id&&c.kind==='initial').map(c=>c.paise))
  const add=sum(cs.filter(c=>c.memberId===m.id&&c.kind==='additional').map(c=>c.paise))
  const share=sum(es.map(e=>e.shares.find(s=>s.memberId===m.id)?.paise??0))
  return {m,ini,add,contrib:ini+add,share,bal:ini+add-share}})
 const T={ini:sum(rows.map(r=>r.ini)),add:sum(rows.map(r=>r.add)),coll:sum(rows.map(r=>r.contrib)),exp:sum(es.map(e=>e.paise)),shares:sum(rows.map(r=>r.share)),bal:sum(rows.map(r=>r.bal))}
 return {rows,T,consistent:T.coll===T.shares+T.bal&&T.exp===T.shares}
}
