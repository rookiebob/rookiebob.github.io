"use strict";
(() => {
  const $ = (selector) => document.querySelector(selector);
  const $$ = (selector) => [...document.querySelectorAll(selector)];
  const stocks = {
    hk03613: { name:"同仁堂国药", code:"03613.HK", unit:"港元", digits:3, ccy:"HKD", market:"hkg/3613" },
    sh603195: { name:"公牛集团", code:"603195.SH", unit:"元", digits:2, ccy:"CNY", market:"sha/603195" }
  };
  const keys=Object.keys(stocks);
  let code=document.body.dataset.code || keys[0], kind="price", period=20, data;
  const src="https://raw.githubusercontent.com/rookiebob/rookiebob.github.io/research-quotes/market.json";
  const sign=(p)=>(p>0?"+":"")+p.toFixed(2)+"%";
  const change=(p,q)=>100*(p/q-1);
  const dates=(s)=>s.slice(5).replace("-", ".");
  const last=a=>a[a.length-1];
  function quote(key){
    const {unit,previous,bars,observations}=data[key];
    const [stamp,price,pe]=last(observations);
    return {...stocks[key],ccy:unit,observations,bars,stamp,price,pe,move:change(price,previous)};
  }
  function valid(rows){
    const positive=x=>Number.isFinite(x) && x>0;
    const series=(arr,n)=>Array.isArray(arr) && arr.length>0 && arr.every((r,i)=>
      Array.isArray(r) && r.length===n && typeof r[0]==="string" && /^20\d\d-\d\d-\d\d$/.test(r[0]) &&
      new Date(r[0]).toISOString().slice(0,10)===r[0] && (i===0||r[0]>arr[i-1][0]) && r.slice(1).every(positive));
    try{
      return Object.keys(rows).length===2 && keys.every(k=>{
        const row=rows[k], b=row.bars,o=row.observations;
        return row.unit===stocks[k].ccy && positive(row.previous) && series(b,2) && b.length>=2 && b.length<=61 && series(o,3) &&
          last(b)[0]===last(o)[0] && Math.abs(last(b)[1]-last(o)[1])<.00051 &&
          last(b)[0]<=new Date(Date.now()+8*36e5).toISOString().slice(0,10);
      });
    } catch { return false; }
  }
  function line(points,small=false){
    const w=small?144:520,h=small?44:180;
    const pad=small?2:9, xmax=w-(small?2:62), ymax=h-(small?3:26);
    const values=points.map(p=>p[1]);
    const hi=Math.max(...values),lo=Math.min(...values);
    const diff=hi-lo || .01;
    const xy=points.map((p,i)=>[pad+(xmax-pad)*i/(points.length-1),pad+(ymax-pad)*(hi===lo ? .5 : (hi-p[1])/diff)]);
    const path=xy.map(([x,y],i)=>(i?"L":"M")+x.toFixed(2)+" "+y.toFixed(2)).join(" ");
    const grid=small?"":[0,.5,1].map(v=>{
      const y=pad+(ymax-pad)*v;
      return '<path d="M'+pad+" "+y+"H"+(xmax+7)+'" stroke="#d6dfd8" stroke-dasharray="3 4"/><text x="'+(w-1)+'" y="'+(y+5)+'" text-anchor="end">'+(hi-v*(hi-lo)).toFixed(2)+'</text>';
    }).join("")+'<text x="'+pad+'" y="'+(h-1)+'">'+dates(points[0][0])+'</text><text x="'+xmax+'" y="'+(h-1)+'" text-anchor="end">'+dates(last(points)[0])+'</text>';
    return '<svg aria-hidden="true" width="100%" viewBox="0 0 '+w+' '+h+'">'+ (small?"":'<defs><linearGradient id="fade" x2="0" y2="1"><stop stop-color="#418f77" stop-opacity=".27"/><stop offset="1" stop-color="#418f77" stop-opacity="0"/></linearGradient></defs>') +grid+
      (small?"":'<path d="'+path+'V'+ymax+"H"+pad+'Z" fill="url(#fade)"/>')+
      '<path d="'+path+'" fill="none" stroke="#166450" stroke-width="'+(small?2.2:3.1)+'" stroke-linejoin="round" stroke-linecap="round"/>'+
      (small?"":'<circle cx="'+xmax+'" cy="'+last(xy)[1]+'" r="5" fill="#b07328" stroke="#fff" stroke-width="2"/>')+"</svg>";
  }
  function renderChart(){
    const q=quote(code), pe=kind==="pe", values=q.bars.slice(-period).map(([t,p])=>[t,pe?p*q.pe/q.price:p]);
    const delta=pe?change(last(values)[1],values[0][1]):q.move;
    $("#figure").textContent=pe?q.pe.toFixed(2):q.price.toFixed(q.digits);
    $("#unit").textContent=pe?"倍":q.unit;
    $("#delta").textContent=(pe?"区间 ":"日涨跌 ")+sign(delta);
    $("#delta").className=delta<0?"neg":"";
    $("#chart-meta").textContent=q.stamp+" · "+(pe?"滚动市盈率":"PE "+q.pe.toFixed(2)+" 倍");
    const plot=$("#plot");
    plot.innerHTML=line(values);
    plot.setAttribute("aria-label",q.name+" "+values[0][0]+" 至 "+q.stamp+(pe?" 固定盈利口径市盈率":" 未复权收盘价")+"，区间变化 "+sign(change(last(values)[1],values[0][1])));
    $("#time-window").textContent=pe?"按最新盈利回算":values.length+" 个交易日　"+sign(change(last(values)[1],values[0][1]));
    $("#chart-note").textContent=pe?"曲线按当日收盘价 ÷ 最新收盘价 × 最新滚动市盈率回算。逐日实录见下表。":"未复权收盘价，区间涨跌未计分红。";
    $("#observations").innerHTML='<p>逐日记录始于 '+q.observations[0][0]+'。收盘价经两个来源交叉核对，滚动市盈率来自腾讯行情。</p>'+
      '<table><thead><tr><th>收盘日</th><th>股价（'+q.unit+'）</th><th>市盈率</th></tr></thead><tbody>'+
      q.observations.slice(-60).reverse().map(([d,p,m])=>'<tr><td>'+d+'</td><td>'+p.toFixed(q.digits)+'</td><td>'+m.toFixed(2)+' 倍</td></tr>').join("")+
      '</tbody></table><p><a href="https://qt.gtimg.cn/q='+code+'">腾讯行情 ↗</a>　<a href="https://stockanalysis.com/quote/'+q.market+'/history/">Stock Analysis ↗</a>　<a href="'+src+'">完整记录 ↗</a></p>';
  }
  function render(fresh){
    const all=keys.map(quote), same=all[0].stamp===all[1].stamp;
    if($("#overview")){
      $(".stamp").textContent=same?all[0].stamp.replaceAll("-","."):"按市场列示";
      $("#overview").textContent=all.map(q=>q.name+(same?"":" "+dates(q.stamp)+" ")+(q.move<0?"跌 ":q.move>0?"涨 ":"持平 ")+Math.abs(q.move).toFixed(2)+"%，收于 "+q.price.toFixed(q.digits)+" "+q.unit).join("。\n")+"。";
      all.forEach((q,i)=>{
        $("#q"+i).textContent=q.price.toFixed(q.digits)+" "+q.unit+"　"+sign(q.move);
        $("#pe"+i).textContent="滚动市盈率 "+q.pe.toFixed(2)+" 倍　·　"+dates(q.stamp);
        $("#s"+i).innerHTML=line(q.bars.slice(-20),true);
      });
    }
    renderChart();
    $("#health").textContent=fresh?"按各市场最近核实的收盘日展示。":"更新源暂不可用，已显示随站存档，请留意日期。";
  }
  for(const selector of ["select","kind","window","filter"]){
    const buttons=$$("[data-"+selector+"]");
    buttons.forEach(b=>b.addEventListener("click",()=>{
      const value=b.dataset[selector];
      buttons.forEach(btn=>btn.setAttribute("aria-pressed",String(btn===b)));
      if(selector==="filter"){
        $$("[data-company]").forEach(r=>r.hidden=value!=="all" && r.dataset.company!==value);
        return;
      }
      if(selector==="select")code=value;
      if(selector==="kind")kind=value;
      if(selector==="window")period=Number(value);
      if(data)renderChart();
    }));
  }
  $(".search input")?.addEventListener("input",event=>{
    const s=event.target.value.trim().toUpperCase();
    $$("[data-card]").forEach(card=>{
      const q=stocks[card.dataset.card];
      card.hidden=!(q.name+q.code+card.dataset.card.toUpperCase()).includes(s);
    });
    $("#empty").hidden=!!$("[data-card]:not([hidden])");
  });
  async function start(){
    const read=async url=>{
      const resp=await fetch(url,{credentials:"omit",referrerPolicy:"no-referrer",signal:AbortSignal.timeout(7000)});
      if(!resp.ok)throw Error("HTTP");
      const result=await resp.json();
      if(!valid(result))throw Error("Invalid feed");
      return result;
    };
    try{data=await read(document.body.dataset.root+"market.json");render(false)}catch{}
    try{
      const remote=await read(src);
      if(data && keys.some(k=>last(data[k].bars)[0]>last(remote[k].bars)[0]))throw Error("Stale");
      data=remote;render(true);
    }catch{
      if(!data)$("#health").textContent="行情暂不可用，未显示未经核实的价格。";
    }
  }
  start();
})();
