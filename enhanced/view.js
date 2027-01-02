'use strict';
(()=>{
const $=id=>document.getElementById(id);
if(typeof snapshot==='undefined'){$('metrics').textContent='回测数据加载失败，请刷新页面。';return}
const f=x=>x.toFixed(2), pct=x=>f(x)+'%', padded=x=>x.toFixed(4);
const names=['黄金 ETF','红利低波','中证 A500','国债期货 T','可用现金'];
const D=snapshot.dates,end=D.at(-1),state={vol:Number(new URLSearchParams(location.search).get('vol')==='unlimited'),mode:0};
let current;
const mark=(id,v)=>[...$(id).children].forEach((b,i)=>b.setAttribute('aria-pressed',String(i===v)));
const table=(cols,body)=>'<thead><tr>'+cols.map(c=>'<th>'+c+'</th>').join('')+'</tr></thead><tbody>'+body.join('')+'</tbody>';
const row=(cells,cl='')=>'<tr class="'+cl+'">'+cells.map(c=>'<td>'+c+'</td>').join('')+'</tr>';
$('dashboard-date').textContent=D[0]+' 至 '+end+' · 主动风险预算 6%';
$('posdate').textContent=end;
const options=snapshot.ten.annual.map(a=>'<option>'+a[0]+'</option>').reverse().join('');
$('range').innerHTML+=options;
$('ordersYear').innerHTML=options;
function metrics(){
 const p=current.stats;
 const gross=current.pos.slice(0,4).reduce((a,b)=>a+b,0);
 const returns=current.nav.map((v,i)=>i?v/current.nav[i-1]-1:0).sort((a,b)=>a-b);
 const q=(returns.length-1)*.05,i=Math.floor(q);
 const tail=returns[i]+(returns[i+1]-returns[i])*(q-i);
 const entries=[
  ['累计收益',pct((current.nav.at(-1)-1)*100),'positive'],
  ['年化收益',pct(p.cagr*100),'positive'],['年化波动',pct(p.vol*100)],
  ['夏普比率',f(p.sharpe)],['最大回撤',pct(p.mdd*100),'negative'],
  ['日 VaR 95%',pct(tail*100),'negative'],['期末杠杆',(gross/100).toFixed(1)+'x'],
  ['期末占用率',(100-current.pos[4]).toFixed(1)+'%']
 ];
 $('metrics').innerHTML=entries.map(([k,n,c='neutral'])=>'<div class="metric"><div class="label">'+k+'</div><div class="value '+c+'">'+n+'</div></div>').join('');
 $('riskSummary').textContent='本档实际跟踪误差为 '+pct(p.te*100)+'，最长连续低于前高 '+p.underwater+' 个交易日。年调仓成交额约为净资产的 '+f(p.turnover)+' 倍，不含初始建仓与移仓。'+(state.vol?'模拟期间有 8 个交易日因可用现金不足减持国债期货。':'');
}
function allocation(){
 const [g,r,a,t,free]=current.pos,used=[g,r,a,100-g-r-a-free,free],gross=g+r+a+t;
 const codes=['518880.SH','921446.CSI','000510CNY010','T.CFE'];
 const labels=['华安黄金ETF','东证红利低波','中证A500','10年期国债期货'];
 const capital=Number($('calc-capital').value);
 const amount=v=>capital>0?'¥'+Math.round(v*capital/100).toLocaleString('zh-CN'):'—';
 const desc=used.map((v,i)=>names[i]+' '+pct(v));
 $('band').setAttribute('aria-label',desc.join('，'));
 $('band').innerHTML=used.map((v,i)=>'<i style="flex:'+Math.max(v,0)+'" title="'+desc[i]+'"></i>').join('');
 const cell=(v,note='')=>'<div class="allocation-cell"><strong>'+v+'</strong><span>'+note+'</span></div>';
 $('allocation').innerHTML=labels.map((name,i)=>
   '<div class="allocation-row"><div class="allocation-asset"><strong data-short="'+['黄金ETF','红利低波','中证A500','国债期货'][i]+'">'+name+'</strong><span>'+codes[i]+'</span></div>'+
   cell(pct(current.pos[i]/gross*100))+cell(amount(current.pos[i]),'占净值 '+pct(current.pos[i]))+
   cell(amount(used[i]),(i===3?'保证金 ':'')+pct(used[i]))+'</div>').join('');
 const totals={occupied:amount(100-free),usage:pct(100-free),free:amount(free),cashShare:pct(free),
               gross:amount(gross),multiple:f(gross/100)+'x',tracking:pct(current.stats.te*100)};
 for(const [id,value] of Object.entries(totals))$(id).textContent=value;
}
$('calc-capital').addEventListener('input',allocation);
function calendar(){
 const months=new Map();
 let base=1;
 for(let i=0;i<D.length;i++){
  const key=D[i].slice(0,7);
  if(i===D.length-1||key!==D[i+1].slice(0,7)){
   months.set(key,100*(current.nav[i]/base-1));base=current.nav[i];
  }
 }
 const headers=Array.from({length:12},(_,i)=>(i+1)+'月');
 const lines=current.annual.slice().reverse().map(([year,total])=>{
  const cells=headers.map((_,i)=>{
   const value=months.get(year+'-'+String(i+1).padStart(2,'0'));
   if(value===undefined)return '<td>—</td>';
   const rgb=value>=0?'9,132,118':'197,100,72';
   return '<td style="background:rgba('+rgb+','+Math.min(.35,.05+Math.abs(value)/24)+')">'+pct(value)+'</td>';
  });
  return '<tr><td>'+year+'</td>'+cells.join('')+'<td>'+pct(total)+'</td></tr>';
 });
 $('monthly').innerHTML=table(['年度',...headers,'合计'],lines);
}
function annual(){
 const data=current.annual,max=Math.max(...data.map(x=>Math.abs(x[1])));
 const lines=data.map(([y,r,dd,vol],i)=>'<tr><td>'+y+(!i||i===data.length-1?' *':'')+'</td><td class="bars"><i style="width:'+Math.abs(r)*100/max+'%"></i></td><td class="'+(r<0?'neg':'pos')+'">'+pct(r)+'</td><td>'+pct(dd)+'</td><td>'+pct(vol)+'</td></tr>');
 $('years').innerHTML='<thead><tr><th>年度</th><th class="bars"></th><th>收益率</th><th>最大回撤</th><th>年化波动</th></tr></thead><tbody>'+lines.reverse().join('')+'</tbody>';
}
function orders(){
 $('orders').innerHTML=table(['成交日',...names],current.orders.filter(v=>v[0].startsWith($('ordersYear').value)).reverse().map(([date,...ws])=>row([date,...ws.map(pct)]) ));
}
let plot=null,focus=-1;
const canvas=$('chart'),ctx=canvas.getContext('2d'),tip=$('tip');
function makeChart(){
 const mode=state.mode,y=$('range').value;
 const start=y?Math.max(0,D.findIndex(d=>d.startsWith(y))-1):0,last=y?D.findLastIndex(d=>d.startsWith(y)):D.length-1;
 let peak=1;
 const nav=current.nav.slice(start,last+1).map(v=>v/current.nav[start]);
 const dd=nav.map(v=>{peak=Math.max(peak,v);return 100*(v/peak-1)});
 $('chartNote').textContent=(y?y+' 年':'全区间')+'收益 '+pct(100*(nav.at(-1)-1))+ '　·　期末净值 '+padded(nav.at(-1))+'　·　最大回撤 '+pct(Math.min(...dd));
 canvas.setAttribute('aria-label',(mode?'日度回撤':'日度净值')+'，左右方向键可逐日查看');
 plot={paths:[mode?dd:nav],start,last,mode};focus=-1;draw();
}
function draw(){
 if(!plot)return;
 const {paths,start,last,mode}=plot,W=canvas.clientWidth,H=canvas.clientHeight,dpr=Math.min(3,window.devicePixelRatio||1);
 canvas.width=W*dpr;canvas.height=H*dpr;ctx.scale(dpr,dpr);
 const left=W<410?39:47,right=W-12,top=12,base=H-28;
 const all=paths.flat(),high=Math.max(...all),low=Math.min(...all),unit=Math.pow(10,Math.floor(Math.log10((high-low||1)/4))),step=[1,1.5,2,2.5,3,4,5,6,8,10].find(n=>n*unit>=(high-low)/5)*unit;
 const lo=Math.floor(low/step)*step,hi=Math.ceil(high/step)*step||0;
 const pos=i=>left+(right-left)*i/(last-start),val=v=>base-(base-top)*(v-lo)/(hi-lo||1);
 plot.left=left;plot.right=right;
 ctx.font='11px "Segoe UI",sans-serif';ctx.fillStyle='#60777e';ctx.textAlign='right';ctx.textBaseline='middle';
 function line(x,y,a,b,c){ctx.beginPath();ctx.moveTo(x,y);ctx.lineTo(a,b);ctx.strokeStyle=c;ctx.lineWidth=1;ctx.stroke()}
 for(let j=0;j<=Math.round((hi-lo)/step);j++){
  let v=lo+j*step,h=val(v);line(left,h,right,h,Math.abs(v)<1e-9?'#a7bfbc':'#e4ecec');ctx.fillText(Number(v.toFixed(3))+(mode===1?'%':''),left-6,h);
 }
 const count=W<450?3:5;
 for(let j=0;j<=count;j++){
  let i=Math.round((last-start)*j/count);ctx.textAlign=j===0?'left':j===count?'right':'center';
  ctx.fillText(D[start+i].slice(0,7),pos(i),H-9);
 }
 const shade=ctx.createLinearGradient(0,top,0,base);shade.addColorStop(0,mode?'#ba58441c':'#0e927022');shade.addColorStop(1,mode?'#ba584402':'#0e927002');
 function path(a){ctx.beginPath();a.forEach((v,i)=>i?ctx.lineTo(pos(i),val(v)):ctx.moveTo(pos(i),val(v)))}
 path(paths[0]);ctx.lineTo(right,val(lo));ctx.lineTo(left,val(lo));ctx.closePath();ctx.fillStyle=shade;ctx.fill();
 const hues=[mode?'#ba5844':'#087467'];
 for(let i=paths.length-1;i>=0;i--){
  path(paths[i]);ctx.strokeStyle=hues[i];ctx.lineWidth=i?1.55:1.95;ctx.lineJoin='round';ctx.stroke()
 }
 const idx=focus<0?last-start:focus;
 if(focus>=0){ctx.setLineDash([3,3]);line(pos(idx),top,pos(idx),base,'#93aaa7');ctx.setLineDash([])}
 paths.forEach((a,i)=>{ctx.beginPath();ctx.arc(pos(idx),val(a[idx]),3.6,0,Math.PI*2);ctx.fillStyle=hues[i];ctx.fill();ctx.lineWidth=1.2;ctx.strokeStyle='#fff';ctx.stroke()});
 tip.hidden=focus<0;
 if(focus>=0){
  tip.innerHTML=D[start+idx]+paths.map((a,i)=>'<br>'+(mode?'回撤':'净值')+'<b>'+(mode?pct(a[idx]):padded(a[idx]))+'</b>').join('');
  tip.style.left=Math.max(0,Math.min(W-tip.offsetWidth,pos(idx)>W/2?pos(idx)-tip.offsetWidth-9:pos(idx)+9))+'px';tip.style.top='5px'
 }
}
canvas.onpointermove=canvas.onpointerdown=e=>{let r=canvas.getBoundingClientRect();focus=Math.round(Math.max(0,Math.min(1,(e.clientX-r.left-plot.left)/(plot.right-plot.left)))*(plot.last-plot.start));draw()};
canvas.onpointerleave=canvas.onblur=()=>{focus=-1;draw()};
canvas.onkeydown=e=>{if(['ArrowLeft','ArrowRight','Escape'].includes(e.key)){e.preventDefault();const n=plot.last-plot.start;focus=e.key==='Escape'?-1:Math.max(0,Math.min(n,(focus<0?n:focus)+(e.key==='ArrowLeft'?-1:1)));draw()}};
function render(){
 current=state.vol?snapshot.uncapped:snapshot.ten;
 mark('vol',state.vol);metrics();makeChart();annual();orders();allocation();calendar();
}
function syncURL(){
 if(!location.protocol.startsWith('http'))return;
 const url=new URL(location.href);
 url.searchParams.delete('te');
 if(state.vol)url.searchParams.set('vol','unlimited');else url.searchParams.delete('vol');
 if(url.href!==location.href)history.replaceState(null,'',url);
}
for(const id of ['vol','mode']){
 [...$(id).children].forEach((btn,i)=>btn.onclick=()=>{
  state[id]=i;mark(id,i);
  if(id==='vol'){render();syncURL()}else makeChart();
 });
}
$('range').onchange=makeChart;$('ordersYear').onchange=orders;
render();syncURL();new ResizeObserver(draw).observe(canvas);
})();
