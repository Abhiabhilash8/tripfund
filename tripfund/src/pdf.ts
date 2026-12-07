import {jsPDF} from 'jspdf'
import atm from 'jspdf-autotable'
const autoTable:typeof atm=(atm as any).default??atm
import {Trip,Member,Contribution,Expense} from './db'
import {summarize,num,fmtDate} from './calc'
const R=(p:number)=>'Rs. '+num(p) // built-in PDF fonts have no ₹ glyph, so "Rs." is used in PDFs
export function buildPdf(t:Trip,ms:Member[],cs:Contribution[],es:Expense[]){
 const d=new jsPDF({unit:'mm',format:'a4'}),W=d.internal.pageSize.getWidth(),S=summarize(ms,cs,es)
 const nm=(id:number)=>ms.find(m=>m.id===id)?.name??'?';let y=18
 const tbl=(o:any)=>{autoTable(d,{startY:y+1,theme:'grid',styles:{fontSize:9,cellPadding:2,overflow:'linebreak'},headStyles:{fillColor:[15,118,110]},footStyles:{fillColor:[226,232,240],textColor:20},margin:{left:14,right:14,bottom:16},...o});y=(d as any).lastAutoTable.finalY}
 const h=(s:string)=>{if(y>250){d.addPage();y=18};y+=9;d.setFont('helvetica','bold').setFontSize(13).setTextColor(15,118,110).text(s,14,y);d.setTextColor(0);y+=1}
 d.setFont('helvetica','bold').setFontSize(20).text(t.name,14,y);y+=6
 d.setFont('helvetica','normal').setFontSize(10).text('TripFund expense report',14,y);y+=2
 h('A. Trip details');tbl({theme:'plain',body:[['Trip name',t.name],['Start date',fmtDate(t.start)],['End date',fmtDate(t.end)],['Members',String(ms.length)],['Report generated',new Date().toLocaleString('en-IN')]],columnStyles:{0:{fontStyle:'bold',cellWidth:45}}})
 const ci=cs.filter(c=>c.kind==='initial'),ca=cs.filter(c=>c.kind==='additional')
 h('B. Initial contributions');tbl({head:[['Member','Amount','Date']],body:ci.map(c=>[nm(c.memberId),R(c.paise),fmtDate(c.date)]),foot:[['Total',R(S.T.ini),'']],columnStyles:{1:{halign:'right'}}})
 h('C. Additional contributions')
 if(ca.length)tbl({head:[['Member','Amount','Date','Note']],body:ca.map(c=>[nm(c.memberId),R(c.paise),fmtDate(c.date),c.note||'-']),foot:[['Total',R(S.T.add),'','']],columnStyles:{1:{halign:'right'}}})
 else{y+=6;d.setFontSize(10).text('None recorded.',14,y)}
 h('D. Day-wise expense history')
 const days=[...new Set(es.map(e=>e.date))].sort()
 if(!days.length){y+=6;d.setFontSize(10).text('No expenses recorded.',14,y)}
 for(const day of days){const list=es.filter(e=>e.date===day).sort((a,b)=>(a.time||'').localeCompare(b.time||'')||(a.id!-b.id!))
  if(y>245){d.addPage();y=18}
  d.setFont('helvetica','bold').setFontSize(11).setTextColor(0).text(fmtDate(day),14,y+8);y+=8
  tbl({head:[['Expense','Amount','Paid by','Participants (share)','Note']],body:list.map(e=>[e.title+(e.time?`\n${e.time}`:''),R(e.paise),nm(e.paidBy),e.shares.map(s=>`${nm(s.memberId)}: ${R(s.paise)}`).join('\n'),e.note||'-']),foot:[['Day total',R(list.reduce((a,e)=>a+e.paise,0)),'','','']],columnStyles:{0:{cellWidth:32},1:{cellWidth:25,halign:'right'},2:{cellWidth:22},4:{cellWidth:36}}})}
 h('E. Individual member summary')
 tbl({head:[['Member','Initial','Additional','Total paid in','Expense share','Balance']],body:S.rows.map(r=>[r.m.name,R(r.ini),R(r.add),R(r.contrib),R(r.share),R(r.bal)]),columnStyles:{1:{halign:'right'},2:{halign:'right'},3:{halign:'right'},4:{halign:'right'},5:{halign:'right'}},styles:{fontSize:8.5,cellPadding:2}})
 h('F. Final financial summary')
 tbl({theme:'grid',body:[['Total initial contributions',R(S.T.ini)],['Total additional contributions',R(S.T.add)],['Total collected',R(S.T.coll)],['Total expenses',R(S.T.exp)],['Remaining group balance',R(S.T.bal)]],columnStyles:{0:{fontStyle:'bold'},1:{halign:'right'}}})
 y+=7;d.setFontSize(9).setFont('helvetica','normal').text(`Check: Total contributions ${R(S.T.coll)} = expense shares ${R(S.T.shares)} + remaining balances ${R(S.T.bal)}  ${S.consistent?'[OK]':'[MISMATCH]'}`,14,y,{maxWidth:W-28})
 const n=d.getNumberOfPages();for(let i=1;i<=n;i++){d.setPage(i);d.setFontSize(8).setTextColor(120).text(`${t.name} - TripFund   |   Page ${i} of ${n}`,W/2,290,{align:'center'})}
 return d}
