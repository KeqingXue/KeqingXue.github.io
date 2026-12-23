"use strict";

// A binary illustration of Eqs. (3), (5) and (7). The six terms describe
// a sensitivity analysis, not a simulation of the optimizer or a fitted model.
(() => {
  const el = id => document.getElementById(id);
  const tr = localize;
  const label = (id, text) => el(id).textContent = text;
  const number = n => n.toFixed(3);
  const pct = n => Math.round(100*n) + "%";
  const pA = .25, xImage = -.65;
  const gaussian = z => Math.exp(-z*z/2)/Math.sqrt(2*Math.PI);
  // TV between N(0,1) and N(a,1) is erf(|a|/sqrt(8)).
  // The power series converges rapidly on 0 <= a <= .90.
  function tv(a) {
    const x = Math.abs(a) / Math.sqrt(8);
    let sum = 0, power = x;
    for(let n=0; n<10; n++) {
      sum += power/(2*n+1);
      power *= -x*x/(n+1);
    }
    return 2*sum/Math.sqrt(Math.PI);
  }
  function terms({fit, batch, rad, source, drift, estimate:q, shift:d}) {
    return [
      fit,
      2*rad + Math.sqrt(Math.log(20)/(2*batch)),
      q*source + (1-q)*.08,
      drift,
      2*Math.abs(q-pA),
      2*(q*tv(d)+(1-q)*tv(d/2))
    ];
  }
  const sum = v => v.reduce((a,b)=>a+b,0);
  const defaults = {fit:.06,batch:128,rad:.02,source:.18,drift:.055,estimate:.34,shift:.45};
  let state = {...defaults};
  let selected = 4;
  const config = {
    fit: [0,.30,.005,number,"Fitting loss","拟合损失"],
    batch: [4,512,1,String,"Batch size Bₜ","批大小 Bₜ"],
    rad: [0,.12,.001,number,"Complexity ℛ","复杂度 ℛ"],
    source: [0,.45,.01,number,"Source risk for A","A 类源风险"],
    drift: [0,.30,.005,number,"Distance from source","距源参数的距离"],
    estimate: [.05,.65,.01,pct,"Prior of A (q)","A 的估计先验 q"],
    shift: [0,.90,.01,x=>x.toFixed(2)+" σ","Visual shift (d)","外观偏移 d"]
  };
  const factors = [
    {key:"fit", color:"#bf9aff", symbol:"A<sub>t</sub>", name:["Current fitting","当前拟合"],
      eq:"Aₜ = ε̂ₜ(h, gₜ)",
      reading:["Every 0.01 of extra loss against the pseudo-labels adds 0.01 to the bound. Even a perfect fit leaves five other terms.","对伪标签的拟合损失每增加 0.01，上界就增加 0.01。即便完全拟合，仍有另外五项。"],
      method:["SynerTTA gives more weight to its cross-entropy surrogate when predictions are reliable.","预测越可靠，SynerTTA 就给拟合项的交叉熵代理损失越高的权重。"]},
    {key:"batch", other:"rad", color:"#78c5ff", symbol:"U<sub>t</sub>", name:["Finite-batch uncertainty","有限批次不确定性"],
      eq:"Uₜ = 2ℛ + M √[ln(1/δₜ) / (2Bₜ)]",
      reading:["At fixed complexity, quadrupling the batch halves the square-root term. The complexity penalty 2ℛ remains.","固定复杂度时，批大小增至四倍，根号项减半，复杂度惩罚 2ℛ 仍然存在。"],
      method:["GSPM restricts the update class. Its complexity can be bounded by that of the full class when the full class contains all allowed masks.","GSPM 限制可更新的参数范围。若完整损失类包含所有允许掩码对应的损失类，其复杂度可作为后者的上界。"]},
    {key:"source", color:"#71e1d0", symbol:"S<sub>t</sub>", name:["Source anchor","源风险锚点"],
      eq:"Sₜ = q · sᴬ + (1 − q) · sᴮ",
      reading:["The frozen model’s source risks are weighted by the estimated target prior q for A and 1 − q for B. Here B’s risk stays at 0.08.","用估计先验 q 和 1 − q 对冻结模型在 A、B 两类上的源风险加权。此处 B 的风险固定为 0.08。"],
      method:["This slider compares hypothetical source models. Once the model and prior are fixed, this term stays constant during the update.","滑块用于比较不同的假想源模型。给定冻结模型和先验估计，这一项在参数更新中保持不变。"]},
    {key:"drift", color:"#95a5ff", symbol:"D<sub>t</sub>", name:["Model drift","模型漂移"],
      eq:"Dₜ = Lₛ,ₜ ‖ϑₜ − θ₀‖₂",
      reading:["This term grows linearly with the distance from the source parameters to the pre-update pseudo-labeler. Here the slope is 1.","源模型参数与更新前伪标签模型参数相距越远，漂移项越大。这里的斜率为 1。"],
      method:["Feature anchoring discourages drift on uncertain images. GSPM limits the size of subsequent parameter updates.","预测不确定时，特征锚定有助于抑制漂移。GSPM 则限制后续参数更新的幅度。"]},
    {key:"estimate", color:"#ffbe83", symbol:"2MΔ<sub>prior</sub>", name:["Prior mismatch","先验失配"],
      eq:"2M · TV(πₜ, π̂ₜ) = 2M |q − 0.25|",
      reading:["The penalty vanishes at the true prior of 25%. Moving five percentage points away adds 0.10 to this term. The same q also reweights the source and conditional terms.","估计值等于真实先验 25% 时，此项为零。偏离 5 个百分点就增加 0.10。q 还会改变源风险与类条件偏移的权重。"],
      method:["RWLA updates the prior estimate more cautiously when a batch is uncertain.","RWLA 在批次不确定时放慢先验更新，减少噪声对历史估计的影响。"]},
    {key:"shift", color:"#fa93b4", symbol:"2MΔ<sub>cond</sub>", name:["Conditional shift","类条件偏移"],
      eq:"2M · Σᵧ π̂ₜ(y) TV(Pₜ(X|y), Pₛ(X|y))",
      reading:["A camera change can alter both classes even when their proportions are known. Greater separation between source and target densities raises the weighted total variation here.","即使已知类别比例，更换相机也可能改变同类图像的分布。此例中，源域和目标域分布相距越远，加权总变差越大。"],
      method:["This motivates adapting normalization scales and biases. With distributions and prior weights fixed, the shift term stays fixed too.","这种变化启发了对归一化层缩放与偏置的适应。给定两域分布和先验权重，这一项也保持固定。"]}
  ];
  const cases = {both:[.34,.45],match:[.25,.45],pure:[.25,0]};
  const caseButtons = all(".cases button");
  const rows = factors.map((f,i)=>{
    const row = document.createElement("div");
    row.className = "term";
    row.style.setProperty("--term",f.color);
    const button = document.createElement("button");
    button.type = "button";
    button.setAttribute("aria-controls","bound-detail");
    button.innerHTML = '<span class="term-symbol">'+f.symbol+'</span><span class="term-name"></span><span class="term-number"></span>';
    button.onclick = () => { historyView=false; select(i); };
    row.append(button);
    [f.key,f.other].filter(Boolean).forEach(key=>{
      const [min,max,step] = config[key];
      const group=document.createElement("label");
      group.htmlFor="vary-"+key;
      group.innerHTML='<span></span><input type="range" id="vary-'+key+'"><output for="vary-'+key+'"></output>';
      const input=group.querySelector("input");
      Object.assign(input,{min,max,step});
      input.dataset.key=key;
      input.onfocus=()=>{ if(horizontal!==key) select(i,key); };
      input.onpointerdown=()=>{ if(horizontal!==key) select(i,key); };
      input.oninput=()=>{
        stopTween();
        state[key]=input.valueAsNumber;
        if(i>=4) bayes();
        if(key!==horizontal) select(i,key); else refresh();
      };
      input.onchange=record;
      row.append(group);
    });
    one(".term-list").append(row);
    return row;
  });
  const axes = (svg,w,h,aria,markup) => {
    svg.setAttribute("viewBox","0 0 "+w+" "+h);
    svg.setAttribute("aria-label",aria);
    svg.innerHTML = markup;
  };
  const line = (x,y,x2,y2,attrs="")=>'<line x1="'+x+'" x2="'+x2+'" y1="'+y+'" y2="'+y2+'" '+attrs+'/>';
  const txt = (x,y,value,align="middle",attrs="")=>'<text x="'+x+'" y="'+y+'" text-anchor="'+align+'" '+attrs+'>'+value+'</text>';
  const point = (x,y,color,r=5)=>'<circle cx="'+x+'" cy="'+y+'" r="'+r+'" fill="'+color+'" stroke="#11142a" stroke-width="2"/>';
  const path = (a,b,steps,X,Y) => Array.from({length:steps+1},(_,i)=>{
    const x = a+(b-a)*i/steps;
    return (i?"L":"M")+X(x).toFixed(2)+" "+Y(x).toFixed(2);
  }).join("");
  function bayes() {
    const q = state.estimate, d = state.shift;
    const a = x=>q*gaussian(x+1.1), b = x=>(1-q)*gaussian(x-1.1);
    const targetA = x=>pA*gaussian(x+1.1+d), targetB = x=>(1-pA)*gaussian(x-1.1+d/2);
    const posterior = (f,g) => (100*f(xImage)/(f(xImage)+g(xImage))).toFixed(1)+"%";
    const est = posterior(a,b), real = posterior(targetA,targetB);
    label("post-est",est);
    label("post-real",real);
    el("estimate").value = Math.round(q*100);
    el("shift").value = Math.round(d*100);
    one('output[for="estimate"]').value = pct(q);
    one('output[for="shift"]').value = config.shift[3](d);
    caseButtons.forEach(btn=>{
      const [p,s] = cases[btn.dataset.case];
      btn.setAttribute("aria-pressed",String(q===p && (btn.dataset.case==="match"?d>0:s===d)));
    });
    const matched = q===pA;
    label("bayes-reading", d===0
      ? (matched ? tr("The curves overlap. With the correct prior and unchanged likelihoods, Bayes’ rule recovers the target posterior.","两组曲线重合。先验准确且类条件分布未变，贝叶斯校正恢复了目标后验。")
        : tr("Only the class mix has changed. Set the estimated prior to 25% to align both pairs of curves.","只有类别比例发生了变化。将先验调到 25%，两组曲线就会重合。"))
      : (matched ? tr("The prior is exact. The curves still differ because the camera changed what each class looks like.","先验已完全准确。相机改变了同类图像的外观，两组曲线仍有差异。")
        : (Number.parseFloat(est)>50 && Number.parseFloat(real)<50
          ? tr("The corrected model favors A, but B is more likely in the target clinic. Try matching the prior to 25%.","校正后的模型倾向于 A，目标医院中这幅图像却更可能属于 B。试着把先验调到 25%。")
          : tr("Matching the prior to 25% changes the heights of the curves. Their peaks remain displaced.","把先验校准到 25% 会改变曲线高度，峰的位置仍然错开。"))));
    const svg = el("densities");
    const w = Math.max(250, Math.round(svg.clientWidth)), h = w<450?255:308;
    const X=x=>34+(x+4.5)/9*(w-46), Y=y=>h-43-y/.40*(h-88);
    const blue="#1689bc", purple="#7753d1";
    let html = "<defs>"+[blue,purple].map((color,i)=>'<linearGradient x1="0" x2="0" y1="0" y2="1" id="fill'+i+'"><stop stop-color="'+color+'" stop-opacity=".36"/><stop offset="1" stop-color="'+color+'" stop-opacity=".035"/></linearGradient>').join("")+"</defs>";
    for(let v=0;v<=4;v++){
      html+=line(X(-4.5),Y(v/10),X(4.5),Y(v/10),'stroke="'+(v?'#e2e3ef':'#acb1c9')+'"');
      html+=txt(26,Y(v/10)+4,(v/10).toFixed(1),"end");
    }
    for(let i=-4;i<=4;i+=2) html+=txt(X(i),Y(0)+19,i);
    html+=txt(w/2,h-2,tr("Image feature","图像特征"));
    html+=txt(w-12,19,tr("Joint density","联合密度"),"end");
    [targetA,targetB].forEach((f,i)=>{
      const curve = path(-4.5,4.5,160,X,x=>Y(f(x)));
      html+='<path d="'+curve+' L'+X(4.5)+' '+Y(0)+' H'+X(-4.5)+' Z" fill="url(#fill'+i+')"/>';
    });
    html+=line(X(xImage),31,X(xImage),Y(0),'stroke="#383955" stroke-width="1.3"');
    html+=txt(w<360?X(xImage)+2:X(xImage),19,'x = −0.65',w<360?"end":"middle",'class="x-label"');
    [targetA,targetB,a,b].forEach((f,i)=>{
      const color=i%2?purple:blue;
      html+='<path d="'+path(-4.5,4.5,160,X,x=>Y(f(x)))+'" fill="none" stroke="'+color+'" stroke-width="'+(i<2?3:2.1)+'" '+(i<2?'':'stroke-dasharray="6 5"')+'/>';
      html+='<circle cx="'+X(xImage)+'" cy="'+Y(f(xImage))+'" r="'+(i<2?5:3.6)+'" fill="'+(i<2?color:"white")+'" stroke="'+(i<2?"white":color)+'" stroke-width="1.8"/>';
    });
    axes(svg,w,h,tr("Prior-corrected probability of A "+est+", target "+real,"A 的校正概率为 "+est+"，目标概率为 "+real),html);
  }

  let horizontal="estimate", historyView=false;
  let baseline=sum(terms(defaults));
  let history=[{...defaults}];
  const modes=all("#views button");
  const inputs=all(".term-list input");
  const different=(a,b)=>Object.keys(defaults).some(key=>a[key]!==b[key]);
  const inputLabel=key=>tr(config[key][4],config[key][5]);
  function record(){
    if(different(history.at(-1),state)) history.push({...state});
    if(historyView) refresh();
  }
  // Each x is an independent evaluation of Eq. (3). Varying q also
  // changes the source anchor and conditional shift. Never clip the sum.
  function drawBound(total) {
    const key=horizontal, [lo,hi,step,format]=config[key];
    const svg=el("sensitivity");
    const w=Math.max(216,Math.round(svg.clientWidth));
    const h=w<430?190:w<560?265:310;
    const left=41, right=w-14, top=20, bottom=h-32;
    let samples, pos, ticks;
    if(historyView){
      const stream=different(history.at(-1),state)?[...history,{...state}]:history;
      const start=Math.max(0,stream.length-30);
      samples=stream.slice(start).map(terms);
      pos=samples.length-1;
      const every=Math.max(1, Math.ceil(pos/(w<390?4:7)));
      ticks=samples.map((_,i)=>[i,String(i+start)]).filter(([i])=>i===pos || i%every===0 && pos-i>=every*.65);
    }else{
      // Sample every attainable slider value, including the exact prior minimum.
      const count=Math.round((hi-lo)/step);
      samples=Array.from({length:count+1},(_,i)=>terms({...state,[key]:Number((lo+i*step).toFixed(6))}));
      pos=(state[key]-lo)/step;
      const grid=key==="estimate"?[.05,.15,.25,.35,.45,.55,.65]:
        key==="batch"?[4,128,256,384,512]:
        Array.from({length:5},(_,i)=>lo+(hi-lo)*i/4);
      ticks=grid.map((v,i)=>[(v-lo)/step,key==="estimate"?pct(v):String(Number(v.toFixed(4)))])
        .filter((_,i)=>w>415 || i%2===0);
    }
    const last=samples.length-1;
    const X=i=>last?left+i/last*(right-left):(left+right)/2;
    const max=Math.max(baseline,...samples.map(sum));
    const unit=max<=.45 ? .05 : max<.92 ? .1 : max<1.86 ? .2 : .4;
    const high=Math.ceil(max*1.06/unit)*unit;
    const Y=v=>bottom-(bottom-top)*v/high;
    const px=X(pos), py=Y(total);
    const coord=(x,y)=>x.toFixed(2)+" "+y.toFixed(2);
    const trace=values=>values.map((v,i)=>(i?"L":"M")+coord(X(i),Y(v))).join("");
    let html='<defs><linearGradient id="bound-glow" x2="0" y2="1"><stop stop-color="#ffffff" stop-opacity=".17"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></linearGradient></defs>';
    const divisions=4;
    for(let i=0;i<=divisions;i++){
      const tick=i*high/divisions;
      html+=line(left,Y(tick),right,Y(tick),'stroke="#363d59" stroke-dasharray="'+(i?"3 5":"0")+'"');
      html+=txt(left-9,Y(tick)+4,tick.toFixed(2),"end");
    }
    for(const [index,value] of ticks){
      html+=txt(X(index),bottom+22,value,last===0?"middle":index===0?"start":index===last?"end":"middle");
    }
    let cumulative=samples.map(()=>0);
    for(const [i,f] of factors.entries()){
      const prev=cumulative;
      cumulative=prev.map((v,j)=>v+samples[j][i]);
      if(last){
        const area=trace(cumulative)+prev.map((_,j)=>"L"+coord(X(last-j),Y(prev[last-j]))).join("")+"Z";
        html+='<path d="'+area+'" fill="'+f.color+'" opacity="'+(i===selected&&!historyView ? .81 : .47)+'"/>';
        html+='<path d="'+trace(cumulative)+'" fill="none" stroke="'+f.color+'" stroke-width=".85" opacity=".85"/>';
      }else{
        html+='<rect x="'+(px-15)+'" y="'+Y(cumulative[0])+'" width="30" height="'+(Y(prev[0])-Y(cumulative[0]))+'" fill="'+f.color+'" opacity=".76"/>';
      }
    }
    if(last) html+='<path d="'+trace(cumulative)+' V'+bottom+' H'+left+' Z" fill="url(#bound-glow)"/>';
    html+=line(left,Y(baseline),right,Y(baseline),'stroke="#ffd092" stroke-width="1.7" stroke-dasharray="6 5"');
    if(last) html+='<path d="'+trace(cumulative)+'" fill="none" stroke="#ffffff" stroke-width="3.1" stroke-linecap="round" stroke-linejoin="round"/>';
    if(historyView) cumulative.slice(0,-1).forEach((v,i)=>html+=point(X(i),Y(v),"#fff",4));
    html+=line(px,py,px,bottom,'stroke="#fff" stroke-width="1.3" stroke-dasharray="3 4" opacity=".9"');
    html+='<circle cx="'+px+'" cy="'+py+'" r="12" fill="#fff" opacity=".19"/>'+point(px,py,"#fff",6.8);
    const axis=historyView?tr("Adjustment number","调整序号"):inputLabel(key)+"  ·  "+format(state[key]);
    label("axis-title",axis);
    axes(svg,w,h,tr("Total upper bound ","总上界 ")+number(total)+tr(", baseline ","，基准 ")+number(baseline)+" · "+axis,html);
  }

  function refresh(){
    const values=terms(state),total=sum(values),delta=total-baseline;
    label("total",number(total));
    label("linked-prior",number(values[4]));
    label("linked-cond",number(values[5]));
    label("reference-value",tr("Change vs. baseline","相对基准变化"));
    label("baseline-label",tr("Baseline ","基准 ")+number(baseline));
    label("bound-delta",(Math.abs(delta)<.0005?"":delta<0?"−":"+")+number(Math.abs(delta)));
    el("bound-delta").style.color=Math.abs(delta)<.0005?"#e1e6fc":delta<0?"#7ae6ce":"#ffabbb";
    modes.forEach((button,i)=>button.setAttribute("aria-pressed",String(i===Number(historyView))));
    rows.forEach((row,i)=>{
      row.querySelector(".term-number").textContent="+"+number(values[i]);
      row.querySelector("button").setAttribute("aria-pressed",String(i===selected&&!historyView));
      row.classList.toggle("chosen",i===selected);
    });
    inputs.forEach(input=>{
      const k=input.dataset.key, [min,max,,format]=config[k];
      const formatted=format(state[k]);
      input.value=state[k];
      input.setAttribute("aria-valuetext",formatted);
      input.style.setProperty("--fill",100*(state[k]-min)/(max-min)+"%");
      input.parentElement.querySelector("output").value=formatted;
      input.parentElement.classList.toggle("chosen-axis",horizontal===k);
    });
    label("sum-note",total>=1
      ?tr("The sum exceeds or equals M = 1. The bound is loose and does not predict the error rate.","上界达到或超过损失上限 M = 1。此时界较松，数值不代表实际错误率。")
      :historyView?tr("Each point sums all six terms after an adjustment. The chart keeps the latest 30 settings.","每个点记录一次调整后的六项之和。图中保留最近 30 组设置。")
      :tr("Each band is one term in Eq. (3). The top edge is their sum. Inputs are illustrative.","每条色带对应式（3）的一项，顶端白线是六项之和。输入为示例值。"));
    drawBound(total);
  }
  function select(i,axis=factors[i].key){
    selected=i;
    horizontal=axis;
    const f=factors[i];
    one(".term-explanation").style.setProperty("--term",f.color);
    rows.forEach((row,j)=>row.querySelector(".term-name").textContent=tr(...factors[j].name));
    inputs.forEach(input=>input.parentElement.querySelector("span").textContent=inputLabel(input.dataset.key));
    label("factor-title",tr(...f.name));
    label("factor-eq",f.eq);
    label("factor-explain",tr(...f.reading));
    label("factor-method",tr(...f.method));
    refresh();
  }
  modes.forEach((button,i)=>button.onclick=()=>{historyView=Boolean(i); refresh();});
  el("pin").onclick=()=>{
    baseline=sum(terms(state));
    refresh();
  };
  let animation=0;
  function stopTween(){cancelAnimationFrame(animation)}
  function applyCase(name) {
    stopTween();
    const [q,defaultShift]=cases[name], q0=state.estimate, d0=state.shift;
    const d=name==="match"?d0:defaultShift;
    const begin=performance.now();
    select(name==="pure"?5:4);
    function draw(stamp){
      const progress=reduceMotion.matches?1:Math.min(1,Math.max(0,(stamp-begin)/570));
      const t=progress*progress*(3-2*progress);
      state.estimate=progress===1?q:q0+(q-q0)*t;
      state.shift=progress===1?d:d0+(d-d0)*t;
      bayes();
      refresh();
      if(progress<1) animation=requestAnimationFrame(draw);
      else record();
    }
    animation=requestAnimationFrame(draw);
  }
  caseButtons.forEach(b=>b.onclick=()=>applyCase(b.dataset.case));
  ["estimate","shift"].forEach((key,i)=>el(key).oninput=()=>{
    stopTween();
    state[key]=el(key).valueAsNumber/100;
    bayes();
    if(selected!==4+i) select(4+i);
    else refresh();
  });
  ["estimate","shift"].forEach(key=>el(key).addEventListener("change",record));
  el("reset").onclick=()=>{
    stopTween();
    state={...defaults};
    baseline=sum(terms(state));
    history=[{...state}];
    historyView=false;
    bayes();
    select(4);
  };
  const timeBars=Array.from({length:10},()=>{
    const tick=document.createElement("i");
    el("time-bars").append(tick);
    return tick;
  });
  function timing(){
    const k=el("when").valueAsNumber;
    timeBars.forEach((bar,i)=>bar.className=i+1===k?"now":i+1>k?"after":"");
    label("time-cost",number((10-k)*.1/10));
    one('output[for="when"]').value=k+" / 10";
    label("time-eq",tr((10-k)+" later steps",(10-k)+" 个后续步骤")+"  ·  Lₛ (T − k) ‖Δθₖ‖ / T = 1 × "+(10-k)+" × 0.1 / 10");
  }
  el("when").oninput=timing;
  function renderTheory(){
    el("views").setAttribute("aria-label",tr("Chart view","图表视图"));
    one(".cases").setAttribute("aria-label",tr("Examples","示例"));
    one(".term-list").setAttribute("aria-label",tr("Bound contributions","上界构成"));
    bayes();
    select(selected,horizontal);
    timing();
  }
  one(".language").addEventListener("click",renderTheory);
  renderTheory();
  let previousWidth=0;
  const observer=new ResizeObserver(()=>{
    const width=el("densities").clientWidth+el("sensitivity").clientWidth;
    if(previousWidth===width)return;
    previousWidth=width;
    bayes();
    refresh();
  });
  observer.observe(el("densities"));
  observer.observe(el("sensitivity"));
})();
