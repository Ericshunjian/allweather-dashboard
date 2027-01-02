'use strict';
const updateReport=(()=>{
  const $=id=>document.getElementById(id);
  const up='#08796b',down='#bb5538',colors=['#c58e28','#0b8476','#c56448','#507ba8','#95abb1','#8f789e'];
  const assets=['黄金 ETF','红利低波','中证 A500','国债期货'],items=[...assets,'现金利息','费用'];
  const dot=i=>'<i class="dot" style="background:'+colors[i]+'"></i>';
  const key=names=>names.map((n,i)=>'<span>'+dot(i)+n+'</span>').join('');
  const sum=a=>a.reduce((p,v)=>p+v,0);
  const signed=v=>(v>=.005?'+':'')+(Math.abs(v)<.005?0:v).toFixed(2);
  const pct=v=>signed(v)+'%';
  const change=(id,v)=>{$(id).className=v<0?'neg':'pos';$(id).textContent=pct(v)};
  const clamp=(x,a,b)=>Math.min(Math.max(x,a),b);
  const shade=(x,scale)=>{
    const opacity=Math.min(.98,.055+.92*Math.abs(x)/scale);
    return 'background:rgba('+(x<0?'187,82,53':'7,119,106')+','+opacity+');color:'+(opacity>.63?'white':'#17363e');
  };
  const plots=new Map();
  // A chart owns its canvas and handlers across changes in the volatility limit.
  function plot(id,config){
    if(plots.has(id)){plots.get(id)(config);return}
    const root=$(id);
    root.innerHTML='<canvas tabindex="0"></canvas><div class="tip" role="status" hidden></div>';
    const [canvas,tip]=root.children,ctx=canvas.getContext('2d');
    let cfg,focus=-1,point;
    function set(next){
      cfg=next;focus=-1;
      canvas.setAttribute('aria-label',cfg.title+'，左右方向键查看数值'+(cfg.choose?'，回车查看归因':''));
      canvas.toggleAttribute('data-click',!!cfg.choose);
      draw();
    }
    function draw(){
      const {labels,rows,names,format,kind,inks=colors,tick='%'}=cfg;
      const bars=kind==='bars'||kind==='parts',stack=kind==='weights',n=labels.length;
      const W=canvas.clientWidth,H=canvas.clientHeight,dpr=Math.min(3,window.devicePixelRatio||1);
      if(!W||!H)return;
      if(canvas.width!==Math.round(W*dpr)||canvas.height!==Math.round(H*dpr)){
        canvas.width=Math.round(W*dpr);canvas.height=Math.round(H*dpr);
      }
      ctx.setTransform(dpr,0,0,dpr,0,0);ctx.clearRect(0,0,W,H);
      ctx.font='11px system-ui, sans-serif';ctx.lineJoin='round';
      let lo=0,hi=stack?100:0;
      if(!stack)for(const row of rows){
        if(kind==='parts'){
          lo=Math.min(lo,sum(row.filter(v=>v<0)));hi=Math.max(hi,sum(row.filter(v=>v>0)));
        }else{lo=Math.min(lo,...row);hi=Math.max(hi,...row)}
      }
      const rough=(hi-lo||1)/4,base=10**Math.floor(Math.log10(rough));
      const step=stack?25:base*[1,1.5,2,2.5,3,4,5,6,8,10].find(v=>v*base>=rough);
      lo=step*Math.floor(lo/step);hi=step*Math.ceil(hi/step)||(!lo?step:0);
      const ticks=Array.from({length:Math.round((hi-lo)/step)+1},(_,i)=>lo+i*step);
      const label=v=>Number(v.toFixed(3))+tick;
      const L=Math.ceil(Math.max(...ticks.map(v=>ctx.measureText(label(v)).width)))+8,R=W-6,T=10,B=H-25;
      const dx=(R-L)/Math.max(1,bars?n:n-1),x=i=>L+(i+(bars ? .5 : 0))*dx,y=v=>B-(v-lo)*(B-T)/(hi-lo);
      point=px=>clamp(Math.round((px-L)/dx-(bars ? .5 : 0)),0,n-1);
      const line=(x0,y0,x1,y1,c)=>{
        ctx.beginPath();ctx.moveTo(x0,y0);ctx.lineTo(x1,y1);ctx.lineWidth=1;ctx.strokeStyle=c;ctx.stroke();
      };
      ctx.fillStyle='#607981';ctx.textBaseline='middle';ctx.textAlign='right';
      for(const v of ticks){
        line(L,y(v),R,y(v),Math.abs(v)<1e-6?'#afc2c3':'#e4edec');ctx.fillText(label(v),L-6,y(v));
      }
      ctx.textAlign='center';
      const count=bars?n:Math.min(n,Math.max(2,Math.floor((R-L)/72)));
      for(let j=0;j<count;j++){
        const i=Math.round((n-1)*j/Math.max(1,count-1)),d=labels[i];
        const s=bars?(d.length===4?d:String(+d.slice(-2))+(W>=430?'月':'')):n<80?d.slice(5):d.slice(0,7);
        const pad=ctx.measureText(s).width/2;
        ctx.fillText(s,clamp(x(i),pad,W-pad),H-9);
      }
      if(bars){
        const w=Math.min(43,dx*.64);
        rows.forEach((r,i)=>{
          if(i===focus||labels[i]===selected){
            ctx.fillStyle='#183c4010';ctx.fillRect(x(i)-dx*.47,T,dx*.94,B-T);
          }
          let positive=0,negative=0;
          r.forEach((v,k)=>{
            const from=v>0?positive:negative;
            ctx.fillStyle=kind==='bars'?(v<0?down:up):inks[k];
            ctx.fillRect(x(i)-w/2,y(from),w,y(from+v)-y(from));
            if(v>0)positive+=v;else negative+=v;
          });
        });
      }else if(stack){
        const lower=rows.map(()=>0);
        names.forEach((_,k)=>{
          ctx.beginPath();
          rows.forEach((r,i)=>ctx.lineTo(x(i),y(lower[i]+r[k])));
          for(let i=n-1;i>=0;i--){ctx.lineTo(x(i),y(lower[i]));lower[i]+=rows[i][k]}
          ctx.closePath();ctx.fillStyle=inks[k];ctx.globalAlpha=.86;ctx.fill();ctx.globalAlpha=1;
        });
      }else{
        names.forEach((_,k)=>{
          ctx.beginPath();rows.forEach((r,i)=>ctx.lineTo(x(i),y(r[k])));
          ctx.lineWidth=names.length===1?1.9:1.5;ctx.strokeStyle=inks[k];ctx.stroke();
          if(names.length===1){
            ctx.lineTo(x(n-1),y(0));ctx.lineTo(L,y(0));ctx.closePath();
            ctx.fillStyle=inks[k]+'10';ctx.fill();
          }
          const i=focus<0?n-1:focus;
          ctx.beginPath();ctx.arc(x(i),y(rows[i][k]),3,0,Math.PI*2);ctx.fillStyle=inks[k];ctx.fill();
        });
      }
      tip.hidden=focus<0;
      if(focus<0)return;
      if(!bars){
        ctx.setLineDash([3,3]);line(x(focus),T,x(focus),B,'#718c95');ctx.setLineDash([]);
      }
      tip.innerHTML=labels[focus]+rows[focus].map((v,i)=>'<div><span>'+(names.length>1?dot(i):'')+names[i]+'</span><b>'+format(v)+'</b></div>').join('');
      tip.style.left=clamp(x(focus)>W/2?x(focus)-tip.offsetWidth-7:x(focus)+7,0,W-tip.offsetWidth)+'px';
    }
    const pick=e=>point(e.clientX-canvas.getBoundingClientRect().left);
    canvas.onpointerdown=canvas.onpointermove=e=>{if(point){focus=pick(e);draw()}};
    canvas.onpointerleave=canvas.onblur=canvas.onpointercancel=()=>{focus=-1;draw()};
    canvas.onclick=e=>{if(cfg.choose)cfg.choose(cfg.labels[pick(e)])};
    canvas.onkeydown=e=>{
      if(e.key==='Enter'&&cfg.choose&&focus>=0){cfg.choose(cfg.labels[focus]);return}
      if(!['ArrowLeft','ArrowRight','Escape'].includes(e.key))return;
      e.preventDefault();const last=cfg.labels.length-1;
      focus=e.key==='Escape'?-1:clamp((focus<0?last:focus)+(e.key==='ArrowLeft'?-1:1),0,last);draw();
    };
    plots.set(id,set);set(config);new ResizeObserver(draw).observe(canvas);
  }

  let D,end,years,cur,data,selected,funding=false;
  function weights(){
    const names=funding?[...assets.slice(0,3),'期货保证金','可用现金']:assets;
    function normalize([g,r,a,t,free]){
      const gross=g+r+a+t;
      return funding?[g,r,a,100-g-r-a-free,free]:[g,r,a,t].map(v=>100*v/gross);
    }
    const today=normalize(cur.pos),gross=sum(cur.pos.slice(0,4));
    let offset=0;
    const stops=today.map((v,i)=>colors[i]+' '+offset+'% '+(offset+=v)+'%');
    $('donut').style.background='conic-gradient('+stops.join(',')+')';
    $('donut').setAttribute('aria-label',today.map((v,i)=>names[i]+v.toFixed(2)+'%').join('，'));
    $('donutLabel').textContent=funding?'资金占用率':'名义杠杆';
    $('donutValue').textContent=funding?(100-cur.pos[4]).toFixed(2)+'%':(gross/100).toFixed(2)+'×';
    $('weightDate').textContent='期末配置 · '+end;
    $('weightKey').innerHTML=today.map((v,i)=>'<div class="weight-item"><span>'+dot(i)+names[i]+'</span><b>'+v.toFixed(2)+'%</b></div>').join('');
    $('basisNote').textContent=funding?'以组合净资产为分母。国债期货按保证金计入，可用现金已扣除保证金。':'以四类资产名义敞口之和为分母。国债期货按合约名义金额计入，现金不参与计算。';
    const rows=data.positions.slice(1).map(r=>normalize(r.map(v=>v/1000)));
    rows[rows.length-1]=today;
    plot('weightPlot',{title:'历史'+(funding?'资金占用':'名义权重'),labels:D.slice(1),rows,names,kind:'weights',format:v=>v.toFixed(2)+'%'});
  }
  function shortSeries(id,start){
    const rows=cur.nav.slice(start).map(v=>[100*(v/cur.nav[start]-1)]),v=rows.at(-1)[0];
    change(id+'Gain',v);
    $(id+'Note').textContent='基准日 '+D[start]+' · 截至 '+end;
    plot(id+'Plot',{title:id==='year'?'年内累计收益':'近一个月累计收益',labels:D.slice(start),names:['累计收益'],rows,inks:[v<0?down:up],format:pct});
  }
  function calendar(readOnly=false){
    const cells=(k,small=false)=>{
      if(!data.periods[k])return '<span></span>';
      const v=data.periods[k][0],annual=k.length===4;
      return '<button '+(readOnly?'disabled ':'')+'data-period="'+k+'" aria-label="'+k+' 收益 '+pct(v)+'" aria-pressed="'+(!readOnly&&k===selected)+'" style="'+shade(v,annual?35:6)+'">'+
        (small?(annual?'年度合计 ':'<span>'+Number(k.slice(5))+'月</span>'):'')+pct(v)+'</button>';
    };
    const months=Array.from({length:12},(_,i)=>String(i+1).padStart(2,'0'));
    $('monthly').innerHTML='<thead><tr><th>年份</th>'+months.map(m=>'<th>'+Number(m)+'月</th>').join('')+'<th>合计</th></tr></thead><tbody>'+
      years.map(y=>'<tr><td>'+y+'</td>'+months.map(m=>'<td>'+cells(y+'-'+m)+'</td>').join('')+'<td>'+cells(y)+'</td></tr>').join('')+'</tbody>';
    $('monthCards').innerHTML=years.map(y=>'<div class="month-total"><b>'+y+' 年</b>'+cells(y,true)+'</div><div class="month-line">'+
      months.map(m=>cells(y+'-'+m,true)).join('')+'</div>').join('');
  }
  function breakdown(){
    document.querySelectorAll('[data-period]').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.period===selected)));
    const [y,m]=selected.split('-'),[total,...parts]=data.periods[selected],max=Math.max(.01,...parts.map(Math.abs));
    $('periodName').textContent=y+' 年'+(m?' '+Number(m)+' 月':'')+' · 收益归因';
    change('periodGain',total);
    $('contributions').innerHTML=parts.map((v,i)=>{
      const w=Math.abs(v)/max*50;
      return '<div><div class="contribution"><span>'+dot(i)+items[i]+'</span><b class="'+(v<0?'neg':'pos')+'">'+signed(v)+'</b></div>'+
        '<div class="diverge"><i style="left:'+(v<0?50-w:50)+'%;width:'+w+'%;background:'+(v<0?down:up)+'"></i></div></div>';
    }).join('');
  }
  function select(k,scroll=true){
    selected=k;$('periodRange').value=k.length===4?'':k.slice(0,4);
    breakdown();comparison();
    const el=$('breakdown'),r=el.getBoundingClientRect();
    if(scroll&&(r.top<0||r.bottom>innerHeight))el.scrollIntoView({block:'center'});
  }
  function comparison(){
    const year=$('periodRange').value;
    const labels=Object.keys(data.periods).filter(k=>year?k.startsWith(year+'-'):k.length===4).sort();
    const title=(year?year+' 年各月':'各年度')+'收益与归因';
    $('periodTitle').textContent=title;
    plot('periodPlot',{title,labels,kind:'bars',rows:labels.map(k=>[data.periods[k][0]]),names:['组合收益'],format:pct,choose:select});
    plot('partsPlot',{title,labels,kind:'parts',rows:labels.map(k=>data.periods[k].slice(1)),names:items,format:signed,tick:'',choose:select});
  }
  function assetReturns(){
    const year=$('assetRange').value;
    const start=Math.max(0,D.findIndex(d=>d.startsWith(year))-1);
    const to=D.findIndex((d,i)=>i>start&&!d.startsWith(year));
    const adj=enhancedHistory.assetNav,last=to<0?D.length:to;
    const rows=adj.slice(start,last).map(row=>row.map((v,i)=>(v/adj[start][i]-1)*100));
    plot('assetsPlot',{title:'资产区间累计收益',labels:D.slice(start,last),names:assets,rows,format:pct});
  }
  function risk(){
    const nav=cur.nav,vol=[],daily=nav.map((v,i)=>i?v/nav[i-1]-1:0);
    for(let i=250;i<nav.length;i++){
      const d=daily.slice(i-249,i+1),mean=sum(d)/250;
      vol.push([Math.sqrt(sum(d.map(v=>(v-mean)**2))/249*252)*100]);
    }
    const lever=data.positions.slice(1).map(r=>[sum(r.slice(0,4))/100000]);
    $('volNow').textContent=vol.at(-1)[0].toFixed(2)+'%';
    $('levNow').textContent=lever.at(-1)[0].toFixed(2)+'×';
    plot('volPlot',{title:'滚动年化波动率',labels:D.slice(250),names:['年化波动率'],rows:vol,inks:[up],format:v=>v.toFixed(2)+'%'});
    plot('leveragePlot',{title:'组合名义杠杆',labels:D.slice(1),names:['名义杠杆'],rows:lever,inks:[colors[3]],format:v=>v.toFixed(2)+'×',tick:'×'});
  }
  function init(){
    selected=end.slice(0,7);years=[...new Set(D.map(d=>d.slice(0,4)))].reverse();
    const options=years.map(y=>'<option value="'+y+'">'+y+' 年</option>').join('');
    $('periodRange').innerHTML=options+'<option value="">各年度</option>';
    $('assetRange').innerHTML+=options;
    $('assetRange').onchange=assetReturns;
    $('periodRange').onchange=()=>{
      const y=$('periodRange').value;
      const keys=Object.keys(data.periods).filter(k=>y?k.startsWith(y+'-'):k.length===4).sort();
      select(keys.at(-1),false);
    };
    $('returns').onclick=e=>{const b=e.target.closest('[data-period]');if(b)select(b.dataset.period)};
    [...$('basis').children].forEach((b,i)=>b.onclick=()=>{
      funding=!!i;
      [...$('basis').children].forEach((btn,j)=>btn.setAttribute('aria-pressed',String(i===j)));
      weights();
    });
    $('partsLegend').innerHTML=key(items);$('assetsLegend').innerHTML=key(assets);
    const short=['黄金','红利低波','A500','国债期货'];
    $('matrix').innerHTML='<thead><tr><th></th>'+short.map(s=>'<th>'+s+'</th>').join('')+'</tr></thead><tbody>'+
      enhancedHistory.correlation.map((r,i)=>'<tr><th>'+short[i]+'</th>'+r.map(v=>'<td style="'+shade(v,1)+'">'+v.toFixed(2)+'</td>').join('')+'</tr>').join('')+'</tbody>';
    $('corrDates').textContent=D.at(-125)+' 至 '+end;
    assetReturns();
  }
  return (current,vol)=>{
    cur=current;D=snapshot.dates;end=D.at(-1);
    const H=typeof enhancedHistory==='undefined'?null:enhancedHistory;
    data=H?.[vol?'uncapped':'ten'];
    if(H?.start!==D[0]||H?.end!==end||data?.positions.length!==D.length||H.assetNav.length!==D.length){
      // Keep NAV-based returns available while a new historical file is propagating.
      for(const id of ['weights','risk','comparison','breakdown'])$(id).hidden=true;
      document.querySelectorAll('.report-links a').forEach(a=>a.hidden=$(a.hash.slice(1)).hidden);
      $('returns').querySelector('small').textContent='历史明细尚未同步，暂仅展示净值收益。';
      years=[...new Set(D.map(d=>d.slice(0,4)))].reverse();
      data={periods:{}};
      let base=1;
      D.forEach((d,i)=>{
        const month=d.slice(0,7);
        if(month!==D[i+1]?.slice(0,7)){
          data.periods[month]=[100*(cur.nav[i]/base-1)];base=cur.nav[i];
        }
      });
      cur.annual.forEach(([year,total])=>data.periods[year]=[total]);
      calendar(true);
    }else{
      if(!years)init();
      weights();calendar();breakdown();comparison();risk();

    }
    shortSeries('year',Math.max(0,D.findIndex(d=>d.startsWith(end.slice(0,4)))-1));
    const date=new Date(end),day=date.getUTCDate();
    date.setUTCDate(0);date.setUTCDate(Math.min(day,date.getUTCDate()));
    const cutoff=date.toISOString().slice(0,10);
    shortSeries('month',Math.max(0,D.findLastIndex(d=>d<=cutoff)));
  };
})();
