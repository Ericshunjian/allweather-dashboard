'use strict';
(()=>{
const $=id=>document.getElementById(id), f=x=>x.toFixed(2), pct=x=>f(x)+'%', sig=x=>(x>0?'+':'')+f(x), color=x=>x<0?'neg':'pos';
const names=['黄金 ETF','红利低波','中证 A500','国债期货 T','可用现金'],colors=['#c38a2c','#088679','#c1644d','#4f78a4','#82959a'];
if(typeof results8==='undefined'||typeof results10==='undefined'){$('status').textContent='回测数据加载失败，请刷新页面。';return}
const {dates:D,trade:T}=results8,end=D.at(-1);let S=results8.series,B=S[0];
const params=new URLSearchParams(location.search);
const state={vol:params.get('vol')==='10'?1:0,budget:/^[1-5]$/.test(params.get('te'))?Number(params.get('te')):3,mode:0,units:0};
const label=i=>i?'增强 '+i+'%':'均衡版';
const table=(cols,body)=>'<thead><tr>'+cols.map(c=>'<th>'+c+'</th>').join('')+'</tr></thead><tbody>'+body.join('')+'</tbody>';
const row=(cells,cl='')=>'<tr class="'+cl+'">'+cells.map(c=>'<td>'+c+'</td>').join('')+'</tr>';
const mark=(id,v)=>[...$(id).children].forEach((b,i)=>b.setAttribute('aria-pressed',String(i+(id==='budget')===v)));
$('asof').textContent='回测区间 '+D[0]+' 至 '+end+'　·　月度调仓';
$('posdate').textContent=end;
const years=B.annual.map(x=>x[0]).reverse();
$('range').innerHTML+=years.map(y=>'<option>'+y+'</option>').join('');
$('ordersYear').innerHTML=[...new Set(T.map(d=>d.slice(0,4)))].reverse().map(y=>'<option>'+y+'</option>').join('');
function metrics(){
 const s=S[state.budget],p=s.stats,b=B.stats;
 $('metrics').innerHTML=[['年化收益',pct(p.cagr*100),pct(b.cagr*100)],['夏普比率',f(p.sharpe),f(b.sharpe)],['最大回撤',pct(p.mdd*100),pct(b.mdd*100)],['年化波动',pct(p.vol*100),pct(b.vol*100)],['期末净值',padded(s.nav.at(-1)),padded(B.nav.at(-1))]].map(([k,n,m])=>'<div class="metric"><p>'+k+'</p><strong>'+n+'</strong><small>均衡版 '+m+'</small></div>').join('');
}
function padded(x){return x.toFixed(4)}
function allocation(){
 let u=state.units;
 function vals(w){
  let [g,r,a,t,free]=w,total=g+r+a+t;
  if(u===1)return [g,r,a,t].map(n=>n*100/total);
  if(u===2)return [g,r,a,100-g-r-a-free,free];
  return [g,r,a,t];
 }
 const v=vals(S[state.budget].pos),b=vals(B.pos),sum=a=>a.reduce((j,k)=>j+k,0);
 $('band').innerHTML=v.map((x,i)=>'<i style="background:'+colors[i]+';flex:'+Math.max(x,0)+'"></i>').join('');
 let rows=v.map((x,i)=>row(['<i class="dot" style="background:'+colors[i]+'"></i>'+(u===2&&i===3?'期货保证金':names[i]),'<b>'+pct(x)+'</b>',pct(b[i])]));
 const total=x=>!u?f(sum(x)/100)+' 倍':'100%';
 rows.push(row([u?'合计':'总名义敞口',total(v),total(b)],'highlight'));
 $('allocation').innerHTML=table(['资产',label(state.budget),'均衡版'],rows);
 $('posNote').textContent=['各项名义市值除以净资产。国债期货采用名义敞口，合计可超过 100%。','四类资产名义市值合计为 100%，不含现金。相对权重不代表风险贡献。','现货市值、期货保证金与可用现金合计为净资产。保证金按模拟持仓计算。'][u];
}
function annual(){
 const s=S[state.budget],n=s.annual.length,top=Math.max(...s.annual.concat(B.annual).map(x=>Math.abs(x[1])));
 let win=0;
 const bars=(a,b)=>'<td class="bars">'+[a,b].map(x=>'<i style="width:'+Math.abs(x)*100/top+'%"></i>').join('')+'</td>';
 const lines=s.annual.map(([y,r,dd],i)=>{
  const b=B.annual[i][1],v=r-b;win+=Number(v>0);
  return '<tr><td>'+y+(i===0||i===n-1?' *':'')+'</td>'+bars(r,b)+'<td><b>'+pct(r)+'</b></td><td>'+pct(b)+'</td><td class="'+color(v)+'">'+sig(v)+'</td><td>'+pct(dd)+'</td></tr>';
 });
 $('years').innerHTML='<thead><tr><th>年度</th><th class="bars">增强版 / 均衡版</th><th>'+label(state.budget)+'</th><th>均衡版</th><th>超额¹</th><th>增强回撤</th></tr></thead><tbody>'+lines.reverse().join('')+'</tbody>';
 $('win').textContent=n+' 个统计年度中有 '+win+' 年跑赢均衡版';
 $('yearNote').textContent='* 首尾年均为部分年度。¹ 超额为两组未舍入的收益率之差，单位为百分点。回撤在各年内独立计算。';
 $('compare').innerHTML=table(['策略','年化收益','年化波动','夏普比率','最大回撤','最长水下期','跟踪误差','年交易额 / 净资产'],S.map(({stats:v},i)=>row([label(i),pct(v.cagr*100),pct(v.vol*100),f(v.sharpe),pct(v.mdd*100),v.underwater+' 个交易日',i?pct(v.te*100):'—',f(v.turnover)+' 倍'],i===state.budget?'highlight':'')));
}
function orders(){
 let y=$('ordersYear').value;
 $('orders').innerHTML=table(['成交日',...names],S[state.budget].orders.map((v,i)=>T[i].startsWith(y)?row([T[i],...v.map(pct)]):'').reverse());
}
let plot=null,focus=-1;
const canvas=$('chart'),ctx=canvas.getContext('2d'),tip=$('tip');
function makeChart(){
 const mode=state.mode,src=S[state.budget],y=$('range').value;
 let start=y?Math.max(0,D.findIndex(d=>d.startsWith(y))-1):0,last=y?D.findLastIndex(d=>d.startsWith(y)):D.length-1;
 let paths=[src,B].map(q=>{
  let peak=1;
  return q.nav.slice(start,last+1).map(v=>{const nav=v/q.nav[start];peak=Math.max(peak,nav);return mode===1?100*(nav/peak-1):nav});
 });
 const delta=100*(src.nav[last]/src.nav[start]-B.nav[last]/B.nav[start]);
 if(mode===2)paths=[paths[0].map((x,i)=>100*(x-paths[1][i]))];
 $('legend').innerHTML=mode===2?'<span>累计收益差（百分点）</span>':'<span>'+label(state.budget)+'</span><span>均衡版</span>';
 $('chartNote').textContent=mode===1?'按所选区间的历史高点计算回撤。区间最大回撤为 '+pct(Math.min(...paths[0]))+'，均衡版为 '+pct(Math.min(...paths[1]))+'。':(y?y+' 年':'全区间')+'增强版收益 '+pct((src.nav[last]/src.nav[start]-1)*100)+'，较均衡版'+(delta<0?'低 ':'高 ')+f(Math.abs(delta))+' 个百分点。';
 plot={paths,start,last,mode};focus=-1;draw();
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
 const shade=ctx.createLinearGradient(0,top,0,base);shade.addColorStop(0,'#0e927022');shade.addColorStop(1,'#0e927002');
 function path(a){ctx.beginPath();a.forEach((v,i)=>i?ctx.lineTo(pos(i),val(v)):ctx.moveTo(pos(i),val(v)))}
 path(paths[0]);ctx.lineTo(right,val(mode===2?0:lo));ctx.lineTo(left,val(mode===2?0:lo));ctx.closePath();ctx.fillStyle=shade;ctx.fill();
 const hues=['#087467','#527ba2'];
 for(let i=paths.length-1;i>=0;i--){
  path(paths[i]);ctx.strokeStyle=hues[i];ctx.lineWidth=i?1.55:1.95;ctx.lineJoin='round';ctx.stroke()
 }
 const idx=focus<0?last-start:focus;
 if(focus>=0){ctx.setLineDash([3,3]);line(pos(idx),top,pos(idx),base,'#93aaa7');ctx.setLineDash([])}
 paths.forEach((a,i)=>{ctx.beginPath();ctx.arc(pos(idx),val(a[idx]),3.6,0,Math.PI*2);ctx.fillStyle=hues[i];ctx.fill();ctx.lineWidth=1.2;ctx.strokeStyle='#fff';ctx.stroke()});
 tip.hidden=focus<0;
 if(focus>=0){
  tip.innerHTML=D[start+idx]+paths.map((a,i)=>'<br>'+(mode===2?'收益差':i?'均衡版':label(state.budget))+'<b>'+(mode===2?sig(a[idx])+' 点':mode?pct(a[idx]):padded(a[idx]))+'</b>').join('');
  tip.style.left=Math.max(0,Math.min(W-tip.offsetWidth,pos(idx)>W/2?pos(idx)-tip.offsetWidth-9:pos(idx)+9))+'px';tip.style.top='5px'
 }
}
canvas.onpointermove=canvas.onpointerdown=e=>{let r=canvas.getBoundingClientRect();focus=Math.round(Math.max(0,Math.min(1,(e.clientX-r.left-plot.left)/(plot.right-plot.left)))*(plot.last-plot.start));draw()};
canvas.onpointerleave=canvas.onblur=()=>{focus=-1;draw()};
canvas.onkeydown=e=>{if(['ArrowLeft','ArrowRight','Escape'].includes(e.key)){e.preventDefault();const n=plot.last-plot.start;focus=e.key==='Escape'?-1:Math.max(0,Math.min(n,(focus<0?n:focus)+(e.key==='ArrowLeft'?-1:1)));draw()}};
function render(){
 S=state.vol?results10.series:results8.series;B=S[0];
 const v=state.vol?10:8;
 $('which').textContent='预测波动上限 '+v+'% · 全区间 · 已扣估算成本';
 $('asof').textContent='回测区间 '+D[0]+' 至 '+end+'　·　月度调仓';
 metrics();makeChart();annual();orders();allocation()}
for(const id of ['budget','vol','mode','units']){
 mark(id,state[id]);
 [...$(id).children].forEach((btn,i)=>btn.onclick=()=>{state[id]=i+Number(id==='budget');mark(id,state[id]);if(id==='budget'||id==='vol'){
 render();
 if(location.protocol.startsWith('http')){let url=new URL(location.href);url.searchParams.set('vol',state.vol?10:8);url.searchParams.set('te',state.budget);history.replaceState(null,'',url)}
 }else if(id==='units')allocation();else makeChart()});
}
$('range').onchange=makeChart;$('ordersYear').onchange=orders;
render();$('status').hidden=true;
new ResizeObserver(draw).observe(canvas);
})();
