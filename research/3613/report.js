'use strict';
// Annual Report 2025, PDF p.5, 31 December year ends.
// [year, revenue HK$'000, owners' profit HK$'000, final HK$, special HK$, reported ROE %]
const historyData = [
  [2016,1084280,420315,.16,0,19.8],
  [2017,1265994,489967,.19,0,19.4],
  [2018,1513873,580720,.23,0,19.9],
  [2019,1432632,556118,.23,.72,20.9],
  [2020,1315346,542456,.24,0,18.1],
  [2021,1556158,607838,.28,0,18.4],
  [2022,1731095,645875,.33,.25,18.5],
  [2023,1524945,540393,.33,0,14.7],
  [2024,1611644,500278,.35,0,12.5],
  [2025,1513357,397216,.37,.03,9.5]
].map(([year,revenue,profit,final,special,roe])=>({
  year, revenue:revenue/1e5, profit:profit/1e5, final, special, roe
}));
const find = sel => document.querySelector(sel);
const each = (sel, fn) => document.querySelectorAll(sel).forEach(fn);
const green='#458678', light='#76ad9c', gold='#be842d';
const views = {
  earnings:{
    unit:'亿港元', max:20, grid:5, bars:['revenue'], line:'profit',
    series:[['revenue','营业收入',green],['profit','归母净利润',gold]],
    note:'2022 年至 2025 年，营收下降 12.6%，归母净利润下降 38.5%。'
  },
  dividend:{
    unit:'港元 / 股', max:1, grid:.25, bars:['final','special'],
    series:[['final','末期股息',green],['special','特别股息',gold]],
    note:'过去十年，仅三个财年有特别股息。2025 年每股拟派 0.40 港元，其中常规股息为 0.37 港元。'
  },
  roe:{
    unit:'%', max:25, grid:5, bars:[], line:'roe',
    series:[['roe','净资产收益率',green]],
    note:'按公司年报口径，ROE 从 2022 年的 18.5% 降至 2025 年的 9.5%，下降了 9 个百分点。'
  }
};
const fmt = (key,value) => key==='roe' ? value.toFixed(1)+'%' : value.toFixed(2);
find('#rows').innerHTML=historyData.slice().reverse().map(d=>'<tr><th scope="row">'+d.year+'</th>'+
 ['revenue','profit','final','special','roe'].map(k=>'<td>'+(k==='special'&&!d[k]?'—':fmt(k,d[k]))+'</td>').join('') + '</tr>').join('');

let view='earnings', selected=-1, left, step, drawing=false;
const chart=find('#chart'), svg=find('#plot'), tip=find('#tip');
function draw(){
  const config=views[view], w=chart.clientWidth, h=chart.clientHeight;
  if(!w || !h)return;
  const small=w<540, years=historyData.length;
  left=(view==='dividend'?34:24);
  step=(w-left-3)/years;
  const top=10, bottom=h-26, barWidth=Math.min(42,step*(small ? .57 : .59));
  const x=i=>left+step*(i+.5),y=v=>bottom-(bottom-top)*v/config.max;
  const seriesColor=key=>config.series.find(s=>s[0]===key)[2];
  const rect=(x,y,width,height,color,r=0)=>'<rect x="'+x+'" y="'+y+'" width="'+width+'" height="'+height+'" rx="'+r+'" fill="'+color+'"/>';
  svg.setAttribute('viewBox','0 0 '+w+' '+h);
  let markup='<defs><linearGradient id="shade" x1="0" x2="0" y1="0" y2="1"><stop stop-color="#63a997" stop-opacity=".35"/><stop offset="1" stop-color="#63a997" stop-opacity=".025"/></linearGradient></defs>';
  for(let mark=0;mark<=config.max;mark+=config.grid){
    markup+='<line stroke="'+(mark?'#d8dfd6':'#c4d1c6')+'" '+(mark?'stroke-dasharray="3 4"':'')+' x1="'+left+'" x2="'+(w-1)+'" y1="'+y(mark)+'" y2="'+y(mark)+'"/>';
    markup+='<text fill="#61756c" x="0" y="'+(y(mark)+4)+'">'+mark+'</text>';
  }
  markup+='<rect id="highlight" width="'+(step-3)+'" y="0" height="'+bottom+'" fill="#d9e7dc" opacity=".58" rx="4" visibility="hidden"/>';
  historyData.forEach((record,i)=>{
    let base=0;
    config.bars.forEach((key,j)=>{
      if(!record[key])return;
      const height=y(base)-y(base+record[key]);
      const fill=(!j && record.year===2025)?'#1e6657':(j?seriesColor(key):light);
      markup+=rect(x(i)-barWidth/2,y(base+record[key]),barWidth,height,fill,Math.min(barWidth*.12,3));
      if(j)markup+=rect(x(i)-barWidth/2,y(base)-Math.min(3,height),barWidth,Math.min(3,height)+3,fill);
      base+=record[key];
    });
    const label=small?'’'+String(record.year).slice(2):record.year;
    markup+='<text x="'+x(i)+'" y="'+(h-4)+'" text-anchor="middle" fill="'+(i===9?'#175547':'#5e7168')+'" '+(i===9?'font-weight="bold"':'')+'>'+label+'</text>';
  });
  if(config.line){
    const k=config.line, points=historyData.map((d,i)=>x(i)+' '+y(d[k])).join(' L');
    if(!config.bars.length)markup+='<path d="M'+points+' L'+x(years-1)+' '+bottom+' L'+x(0)+' '+bottom+' Z" fill="url(#shade)"/>';
    markup+='<path d="M'+points+'" stroke="'+seriesColor(k)+'" stroke-width="'+(small?2:2.6)+'" fill="none" stroke-linejoin="round" />';
    markup+=historyData.map((d,i)=>'<circle cx="'+x(i)+'" cy="'+y(d[k])+'" r="'+(small?3:4)+'" fill="'+seriesColor(k)+'" stroke="#fffdf7" stroke-width="1.6"/>').join('');
  }
  svg.innerHTML=markup;
  find('#legend').innerHTML=config.series.map(([key,label,color])=>'<span class="key"><i style="--color:'+(key===config.bars[0]?light:color)+'" class="'+(key===config.line?'line':'')+'"></i>'+label+'</span>').join('')+'<small>单位 '+config.unit+'</small>';
  find('#takeaway').textContent=config.note;
  each('[data-view]',b=>b.setAttribute('aria-pressed',String(b.dataset.view===view)));
  selectPoint(selected);
}
function selectPoint(i){
  selected=i;
  const shade=find('#highlight');
  if(!shade)return;
  tip.hidden=i<0;
  shade.setAttribute('visibility',i<0?'hidden':'visible');
  if(i<0)return;
  const d=historyData[i], config=views[view];
  shade.setAttribute('x',left+step*i+1.5);
  tip.innerHTML='<b>'+d.year+' 财年</b>'+config.series.map(([key,label])=>'<span>'+label+'<em>'+fmt(key,d[key])+'</em></span>').join('')+
    (view==='dividend'?'<span>合计<em>'+fmt('',d.final+d.special)+'</em></span>':'');
  const center=left+step*(i+.5),gap=step*.55;
  tip.style.left=Math.max(0,Math.min(chart.clientWidth-tip.offsetWidth,center+(center<chart.clientWidth/2?gap:-tip.offsetWidth-gap)))+'px';
}
function pointFromEvent(event){
  const pos=event.clientX-chart.getBoundingClientRect().left-left;
  selectPoint(Math.min(historyData.length-1,Math.max(0,Math.floor(pos/step))));
}
each('[data-view]',button=>button.addEventListener('click',()=>{
  view=button.dataset.view;
  selected=-1;
  draw();
}));
chart.addEventListener('pointerdown',pointFromEvent);
chart.addEventListener('pointermove',e=>{if(e.pointerType==='mouse'||e.buttons)pointFromEvent(e)});
chart.addEventListener('pointerleave',e=>{if(e.pointerType==='mouse')selectPoint(-1)});
chart.addEventListener('pointercancel',()=>selectPoint(-1));
chart.addEventListener('blur',()=>selectPoint(-1));
document.addEventListener('pointerdown',e=>{if(!chart.contains(e.target))selectPoint(-1)});
chart.addEventListener('keydown',e=>{
  if(e.key==='Escape')return selectPoint(-1);
  if(!['ArrowLeft','ArrowRight','Home','End'].includes(e.key))return;
  e.preventDefault();
  if(e.key==='Home')selectPoint(0);
  else if(e.key==='End')selectPoint(historyData.length-1);
  else if(e.key==='ArrowLeft')selectPoint(selected<=0?historyData.length-1:selected-1);
  else selectPoint((selected+1)%historyData.length);
});
draw();
if(window.ResizeObserver)new ResizeObserver(draw).observe(chart);
else window.addEventListener('resize',draw);

// All values except per-share figures and rates are in HK$100m.
const assumptions={cap:54.16,cash:21.53,shares:8.371,freeCashFlow:3.69,payout:.715,tax:.20,required:.05,discount:.20};
find('#print-rows').innerHTML=historyData.slice(-4).map(d=>'<tr><td>'+[d.year,d.revenue.toFixed(2),d.profit.toFixed(2),(d.final+d.special).toFixed(2),d.roe.toFixed(1)+'%'].join('</td><td>')+'</td></tr>').join('');
function valuation(p){
  const {cap,cash,shares,freeCashFlow,payout,tax,required,discount}=assumptions;
  const recognised=cash*p/100, distribution=freeCashFlow*payout*(1-tax);
  const rate=distribution/(cap-recognised), price=(distribution/required+recognised)*(1-discount)/shares;
  return {recognised,rate,price,gap:(rate-required)*100};
}
find('#print-model').innerHTML=[0,50,100].map(p=>{
  const {recognised,rate,price}=valuation(p);
  return '<tr><td>'+[p+'%',(assumptions.cap-recognised).toFixed(2),(rate*100).toFixed(2)+'%',price.toFixed(2)].join('</td><td>')+'</td></tr>';
}).join('');
const slider=find('#portion');
function calculate(){
  const p=Number(slider.value);
  const {recognised,rate,price,gap}=valuation(p);
  find('#pct').textContent=p+'%';
  slider.setAttribute('aria-valuetext',p+'%，扣除 '+recognised.toFixed(2)+' 亿港元');
  slider.style.setProperty('--progress',p+'%');
  each('[data-cash]',b=>b.setAttribute('aria-pressed',String(Number(b.dataset.cash)===p)));
  find('#yield').innerHTML=(100*rate).toFixed(2)+'<small>%</small>';
  find('#value').innerHTML=price.toFixed(2)+'<small>港元</small>';
  find('#bar').style.width=Math.min(100,rate/.08*100)+'%';
  find('#compare').textContent=(p===0?'按全部市值计算':'扣除 '+recognised.toFixed(2)+' 亿港元后')+'，模型回报率'+(gap>0?'高于':'低于')+'门槛 '+Math.abs(gap).toFixed(2)+' 个百分点。';
}
each('[data-cash]',b=>b.addEventListener('click',()=>{slider.value=b.dataset.cash;calculate()}));
slider.addEventListener('input',calculate);
calculate();

const navLinks=Array.from(document.querySelectorAll('nav a'));
const sections=navLinks.map(link=>find(link.hash));
function onScroll(){
  const top=find('.mast').offsetHeight+45;
  const length=document.documentElement.scrollHeight-innerHeight;
  const index=scrollY>=length-2 ? sections.length-1 : sections.reduce((curr,section,i)=>section.getBoundingClientRect().top<=top?i:curr,0);
  navLinks.forEach((a,i)=>{if(i===index)a.setAttribute('aria-current','location');else a.removeAttribute('aria-current')});
  find('.scroll-progress').style.transform='scaleX('+Math.max(0,Math.min(1,scrollY/(length||1)))+')';
  drawing=false;
}
addEventListener('scroll',()=>{if(!drawing){drawing=true;requestAnimationFrame(onScroll)}},{passive:true});
addEventListener('resize',onScroll);
addEventListener('load',onScroll);
document.addEventListener('toggle',onScroll,true);
onScroll();

let saved;
addEventListener('beforeprint',()=>{
  saved={view,portion:slider.value,expanded:Array.from(document.querySelectorAll('details[open]'))};
  each('details',d=>{d.open=!d.classList.contains('tabular')});
  view='earnings';selected=-1;slider.value='100';draw();calculate();
});
addEventListener('afterprint',()=>{
  if(!saved)return;
  view=saved.view;slider.value=saved.portion;
  each('details',d=>{d.open=saved.expanded.includes(d)});
  draw();calculate();saved=null;
});
