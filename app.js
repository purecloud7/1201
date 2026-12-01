const PALACES=['경복궁','창덕궁','창경궁','덕수궁','종묘'];
const GROUPS=['유료','무료','내국인','영어권','일어권','중어권','기타외국인'];
const numberFormat=new Intl.NumberFormat('ko-KR');
let rows=[];
const $=s=>document.querySelector(s);
const parsedDate=s=>new Date(`${s}T00:00:00`);
async function loadData(){
  const response=await fetch('data/visitors.csv');
  if(!response.ok) throw new Error('자료 파일을 불러오지 못했습니다.');
  const text=(await response.text()).replace(/^\uFEFF/,'').trim();
  const lines=text.split(/\r?\n/); const heads=lines[0].split(',');
  rows=lines.slice(1).filter(Boolean).map(line=>{const cells=line.split(',');const item={일자:cells[0]};heads.slice(1).forEach((key,i)=>item[key]=Number(cells[i+1]));return item;});
  renderOverview(); renderChart();
}
function val(row,palace,group){if(group==='전체')return Number(row[`${palace}(유료)`]||0)+Number(row[`${palace}(무료)`]||0);if(group==='외국인')return ['영어권','일어권','중어권','기타외국인'].reduce((n,g)=>n+Number(row[`${palace}(${g})`]||0),0);return Number(row[`${palace}(${group})`]||0)}
function totalFor(row,palace){return val(row,palace,'전체')}
function renderOverview(){
 const all=rows.flatMap(r=>PALACES.map(p=>({date:r.일자,palace:p,value:totalFor(r,p)})));
 const total=all.reduce((s,x)=>s+x.value,0);const avg=Math.round(total/365);const peak=all.reduce((a,b)=>b.value>a.value?b:a,all[0]);const sumByPalace=PALACES.map(p=>({p,n:rows.reduce((s,r)=>s+totalFor(r,p),0)})).sort((a,b)=>b.n-a.n);
 $('#metrics').innerHTML=[['연간 총 관람객',numberFormat.format(total),'5개 궁궐 합계'],['일평균 관람객',numberFormat.format(avg),'365일 기준'],['하루 최다 관람객',numberFormat.format(peak.value),`${peak.date} · ${peak.palace}`],['관람객이 가장 많은 궁궐',sumByPalace[0].p,`${numberFormat.format(sumByPalace[0].n)}명`]].map(([label,value,note],i)=>`<article class="metric"><div class="metric-label">${label}</div><div class="metric-value">${value}${i<3?'<small>명</small>':''}</div><div class="metric-note">${note}</div></article>`).join('');
}
function monthly(palace){return Array.from({length:12},(_,i)=>rows.filter(r=>Number(r.일자.slice(5,7))===i+1).reduce((s,r)=>s+(palace==='전체 궁궐'?PALACES.reduce((x,p)=>x+totalFor(r,p),0):totalFor(r,palace)),0))}
function renderChart(){const canvas=$('#chart'),ctx=canvas.getContext('2d'),data=monthly($('#palace-select').value);const ratio=window.devicePixelRatio||1;const w=canvas.clientWidth,h=canvas.clientHeight;canvas.width=w*ratio;canvas.height=h*ratio;ctx.scale(ratio,ratio);ctx.clearRect(0,0,w,h);const left=42,right=8,top=8,bottom=25,cw=w-left-right,ch=h-top-bottom;const max=Math.max(...data);ctx.font='10px DM Sans, sans-serif';ctx.textAlign='right';ctx.textBaseline='middle';for(let i=0;i<=3;i++){const y=top+ch*i/3;ctx.strokeStyle='#edf0ec';ctx.beginPath();ctx.moveTo(left,y);ctx.lineTo(w-right,y);ctx.stroke();ctx.fillStyle='#95a098';ctx.fillText(numberFormat.format(Math.round(max*(1-i/3)/10000)*10000),left-7,y)}const gap=7,bw=(cw-gap*11)/12;data.forEach((n,i)=>{const bh=n/max*ch,x=left+i*(bw+gap),y=top+ch-bh;ctx.fillStyle=i===new Date().getMonth()?'#176d56':'#79a992';ctx.beginPath();ctx.roundRect(x,y,bw,bh,4);ctx.fill();ctx.fillStyle='#78837d';ctx.textAlign='center';ctx.textBaseline='top';ctx.fillText(`${i+1}월`,x+bw/2,top+ch+8)})}
function infer(question){
 const q=question.replace(/\s/g,'');let palace=PALACES.find(p=>q.includes(p))||'경복궁';
 let group=GROUPS.find(g=>q.includes(g))||(/외국인/.test(q)?'외국인':'전체');
 let start='2025-01-01',end='2025-12-31';
 const exact=q.match(/(2025)[년/-]?(\d{1,2})[월/-](\d{1,2})일?/);
 const month=q.match(/2025년?(\d{1,2})월/);
 const year=q.match(/2025년/);
 if(exact){const m=exact[2].padStart(2,'0'),d=exact[3].padStart(2,'0');start=end=`2025-${m}-${d}`}
 else if(month){const m=Number(month[1]);start=`2025-${String(m).padStart(2,'0')}-01`;end=`2025-${String(m).padStart(2,'0')}-${String(new Date(2025,m,0).getDate()).padStart(2,'0')}`}
 else if(/1월/.test(q)){start='2025-01-01';end='2025-01-31'}
 const datedRows=rows.filter(r=>r.일자>=start&&r.일자<=end);
 let operation='sum';if(/평균|하루.?평균|일평균/.test(q))operation='average';else if(/가장많|최다|최고|제일많|많았던날/.test(q))operation='max';else if(/가장적|최소|최저|적었던날/.test(q))operation='min';else if(/며칠|일수|날짜수/.test(q))operation='count';
 return{palace,group,start,end,datedRows,operation,exact:Boolean(exact),year:Boolean(year)};
}
function answerQuestion(question){const a=infer(question);if(!a.datedRows.length)return {error:'해당 기간의 자료를 찾지 못했습니다. 2025년 날짜를 기준으로 질문해 주세요.'};const numbers=a.datedRows.map(r=>({date:r.일자,value:val(r,a.palace,a.group)}));let result,detail;
 if(a.operation==='sum'){result=numbers.reduce((s,x)=>s+x.value,0);detail=`${a.start}부터 ${a.end}까지 ${numbers.length}일의 값을 합산했습니다.`}
 else if(a.operation==='average'){result=Math.round(numbers.reduce((s,x)=>s+x.value,0)/numbers.length*100)/100;detail=`${numbers.length}일의 평균입니다.`}
 else if(a.operation==='max'||a.operation==='min'){const sorted=[...numbers].sort((x,y)=>a.operation==='max'?y.value-x.value:x.value-y.value);result=sorted[0].value;detail=`${sorted[0].date}에 ${a.palace}에서 가장 ${a.operation==='max'?'많':'적'}었습니다.`}
 else{result=numbers.length;detail='자료가 있는 날짜 수입니다.'}
 if(a.exact)detail=`${a.start} 자료를 조회했습니다.`;
 return {...a,result,detail};
}
function showAnswer(question){const box=$('#answer');box.hidden=false;box.innerHTML='<div class="answer-top"><strong>궁궐 데이터 Agent</strong><span>질문 분석 완료</span></div><div class="answer-text">처리 중…</div>';setTimeout(()=>{const a=answerQuestion(question);if(a.error){box.querySelector('.answer-text').innerHTML=`<span class="error">${a.error}</span>`;return}const phrase=a.operation==='max'||a.operation==='min'?`${a.detail} `:'';box.querySelector('.answer-text').textContent=`${a.palace} ${a.group} 관람객은 ${numberFormat.format(a.result)}명입니다. ${phrase}${a.exact?'':a.detail}`;const tool=a.exact?'search_documents':'visitor_stats';box.querySelector('.answer-top span').textContent=`사용한 기능: ${tool}`;const meta=document.createElement('div');meta.className='answer-meta';meta.innerHTML=`<span>${a.palace}</span><span>${a.group}</span><span>${a.start} — ${a.end}</span><span>${a.operation}</span>`;const src=document.createElement('div');src.className='answer-source';src.textContent='원본 CSV에서 계산 · 자료: 국가유산청 궁능유적본부 「4대궁 관람객 수 현황」';box.append(meta,src);box.scrollIntoView({behavior:'smooth',block:'nearest'})},180)}
$('#ask-form').addEventListener('submit',e=>{e.preventDefault();const q=$('#question').value.trim();if(q)showAnswer(q)});
document.querySelectorAll('[data-question]').forEach(b=>b.addEventListener('click',()=>{$('#question').value=b.dataset.question;showAnswer(b.dataset.question)}));
$('#palace-select').addEventListener('change',renderChart);window.addEventListener('resize',()=>rows.length&&renderChart());
loadData().catch(error=>{$('#metrics').innerHTML=`<div class="metric error">${error.message}</div>`});
