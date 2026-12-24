(function(){
  'use strict';
  const C=OfferCore, $=s=>document.querySelector(s);
  const esc=x=>String(x??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const seed=C.validate(JSON.parse($('#offer-data').textContent)), key='resume-ssot-offer-board-v1:'+seed.boardId;
  let state=C.clone(seed), base=C.clone(seed), conflicts=[], activeId='', draft=null, editAction=null, storageError='';
  const fmt=(n,unit='w')=>C.known(n)?(n/(unit==='w'?10000:1000)).toLocaleString('en-US',{useGrouping:false,maximumFractionDigits:1})+unit:'待确认';
  const show=v=>v==null||v===''?'待确认':typeof v==='boolean'?(v?'是':'否'):String(v);
  let lastSaved=null;
  try {const cached=JSON.parse(localStorage.getItem(key)||'null');if(cached){C.validate(cached.data);C.validate(cached.base);const merged=C.merge(cached.base,cached.data,seed);state=merged.data;conflicts=[...(cached.conflicts||[]),...merged.conflicts];lastSaved=C.clone(cached.data);}}catch(e){storageError='本机缓存读取失败；请先导出当前资料并检查浏览器存储：'+e.message;}
  const connect=$('#connectFile'), status=$('#fileStatus');
  let handle=null, remembered=null, busy=false, queued=false, db=null;
  const pathKey=location.pathname+':'+seed.boardId;
  function remember(file){
    if(!db)return;
    try{
      const store=db.transaction('files','readwrite').objectStore('files');
      if(file)store.put(file,pathKey);else store.delete(pathKey);
    }catch{db=null;}
  }
  function fileStatus(message){
    status.textContent=message;
    connect.textContent=handle?'关闭自动保存':remembered?'重新授权保存':'开启自动保存';
    connect.disabled=busy;
  }
  async function readBoard(file){
    const html=await (await file.getFile()).text();
    const match=/<script id="offer-data" type="application\/json">([^<]*)<\/script>/.exec(html);
    if(!match||file.name!==decodeURIComponent(location.pathname.split('/').pop()))throw Error('请选择当前看板的原文件');
    const data=C.validate(JSON.parse(match[1]));
    if(data.boardId!==seed.boardId)throw Error('所选文件属于另一张看板');
    return {html,data,index:match.index+match[0].indexOf('>')+1,length:match[1].length};
  }
  async function flushFile(){
    if(!handle)return;
    if(busy){queued=true;return;}
    if(conflicts.length){fileStatus('有冲突，已暂停写回，请先选择保留的值');return;}
    busy=true;
    fileStatus('保存中…');
    let stream;
    try{
      const disk=await readBoard(handle);
      if(base.records.some(r=>!disk.data.records.some(d=>d.id===r.id)))throw Error('文件中有记录被移除，请导出草稿后刷新核对');
      const merged=C.merge(base,state,disk.data);
      if(merged.conflicts.length){
        base=disk.data;state=merged.data;conflicts=merged.conflicts;
        cacheDraft();render();fileStatus('有冲突，已暂停写回，请先选择保留的值');return;
      }
      const snapshot=C.clone(state), next=merged.data;
      if(!C.equal(next,disk.data)){
        next.updatedAt=new Date().toISOString();
        for(const r of next.records)if(!C.equal(r,disk.data.records.find(d=>d.id===r.id)))r.updatedAt=next.updatedAt;
        const json=JSON.stringify(C.validate(next)).replace(/</g,'\\u003c');
        const output=disk.html.slice(0,disk.index)+json+disk.html.slice(disk.index+disk.length);
        stream=await handle.createWritable({mode:'exclusive'});
        await stream.write(output);
        if(conflicts.length||await (await handle.getFile()).text()!==disk.html)throw Error('写入期间文件发生变化，请重新连接并核对');
        await stream.close();stream=null;
        if(await (await handle.getFile()).text()!==output)throw Error('文件回读不一致，请核对');
      }
      const latest=C.merge(snapshot,state,next);
      base=next;state=latest.data;conflicts.push(...latest.conflicts);
      cacheDraft();render();
      fileStatus(conflicts.length?'有冲突，已暂停写回':'已保存到 '+handle.name);
    }catch(err){
      if(stream)await stream.abort().catch(()=>{});
      handle=remembered=null;
      fileStatus('保存失败，'+err.message+'。请重新连接或导出记录。');
      remember(null);
    }finally{
      busy=false;connect.disabled=false;
      if(queued){queued=false;flushFile();}
    }
  }
  function cacheDraft(){try{const cached=JSON.parse(localStorage.getItem(key)||'null');if(cached&&lastSaved&&!C.equal(cached.data,lastSaved)){C.validate(cached.data);const merged=C.merge(lastSaved,state,cached.data);state=merged.data;conflicts.push(...merged.conflicts,...(cached.conflicts||[]));}conflicts=Array.from(new Map(conflicts.map(c=>[JSON.stringify(c),c])).values());localStorage.setItem(key,JSON.stringify({base,data:state,conflicts}));lastSaved=C.clone(state);storageError='';}catch(e){storageError='本机保存失败，请立即导出记录：'+e.message;}}
  function persist(){cacheDraft();render();flushFile();}
  window.addEventListener('beforeunload',e=>{if(busy){e.preventDefault();e.returnValue=true;}});
  connect.onclick=async()=>{
    if(handle){handle=remembered=null;remember(null);fileStatus('自动保存已关闭，修改仅存于浏览器');return;}
    connect.disabled=true;
    try{
      const file=remembered||(await window.showOpenFilePicker({types:[{description:'HTML',accept:{'text/html':['.html']}}]}))[0];
      if(await file.requestPermission({mode:'readwrite'})!=='granted')throw Error('未获得读写权限');
      await readBoard(file);
      handle=file;remembered=file;remember(file);await flushFile();
    }catch(err){
      handle=remembered=null;fileStatus(err.name==='AbortError'?'已取消，修改仅存于浏览器':'连接失败，'+err.message);
      remember(null);
    }finally{connect.disabled=false;}
  };
  if(!window.showOpenFilePicker){
    connect.hidden=true;status.textContent='当前浏览器仅保存草稿，可用桌面版 Chrome 或 Edge 开启原文件自动保存。';
  }else try{
    const request=indexedDB.open('offer-file-handles',1);
    request.onupgradeneeded=()=>request.result.createObjectStore('files');
    request.onsuccess=()=>{
      db=request.result;
      const saved=db.transaction('files').objectStore('files').get(pathKey);
      saved.onsuccess=async()=>{
        if(!saved.result||handle||connect.disabled)return;
        remembered=saved.result;
        fileStatus('请授权继续保存到 '+remembered.name);
        if(await remembered.queryPermission({mode:'readwrite'})==='granted'&&remembered===saved.result&&!connect.disabled){
          handle=remembered;flushFile();
        }
      };
    };
  }catch{fileStatus('请在本次打开看板后选择原文件');}
  function records(){return state.records.filter(r=>$('#archived').checked||!C.val(r,'archived'));}
  function current(){return state.records.find(r=>r.id===activeId);}
  function editable(){return draft||current();}
  function pending(r){return C.groups.slice(0,5).flatMap(g=>g[2]).filter(([k])=>r.cells[k]?.value==null||r.cells[k]?.value===''||['待确认','存在冲突'].includes(r.cells[k]?.status)).length;}
  function title(r){return C.val(r,'company')||'未命名机会';}
  function update(key,value){const r=editable();r.cells[key]={...(r.cells[key]||C.cell()),value};r.updatedAt=new Date().toISOString();if(!draft)persist();else render();}
  function fieldButton(key,label='编辑'){return `<button class="quiet small" data-edit="${esc(key)}">${label}</button>`;}
  function recordSelect(){return `<label>当前机会 <select id="recordSelect">${records().map(r=>`<option value="${esc(r.id)}" ${r.id===activeId?'selected':''}>${esc(title(r))} · ${esc(C.val(r,'position')||'岗位待确认')}</option>`).join('')}</select></label>`;}
  function render(){
    const list=records();if(!list.some(r=>r.id===activeId))activeId=list[0]?.id||'';
    $('#saveState').textContent=storageError||(C.equal(state,base)?'':'修改已保存在本浏览器。');
    $('#stats').innerHTML=[['参与比较',list.length],['正式通知',list.filter(r=>C.val(r,'stage')==='正式通知').length],['待核实项目',list.reduce((s,r)=>s+pending(r),0)],['已存方案',list.reduce((s,r)=>s+r.versions.length,0)]].map(([t,n])=>`<div class="stat"><strong>${n}</strong><span>${t}</span></div>`).join('');
    $('#conflicts').innerHTML=privateChart&&conflicts.length?'存在修改冲突，请退出保密模式核对。':conflicts.map((c,i)=>`<div class="conflict"><b>同一项目有不同修改：${esc(title(state.records.find(r=>r.id===c.id)))} / ${esc(c.key)}</b><p>请选择保留的值，或先导出交给 AI 核实。</p><div class="fields"><div>本机修改<pre>${esc(JSON.stringify(c.local.value,null,2))}</pre><button data-resolve="${i}" data-side="local">保留本机值</button></div><div>文件／导入值<pre>${esc(JSON.stringify(c.incoming.value,null,2))}</pre><button data-resolve="${i}" data-side="incoming">保留文件值</button></div></div></div>`).join('');
    if(draft&&draft.id!==activeId)draft=null;
    if(!list.length){$('#content').innerHTML='<div class="empty">点击“新增机会”建立第一列。</div>';return;}
    renderTable(list);
  }
  function displayValue(r,k){
    const v=C.val(r,k);
    if(k==='start'&&/^\d{4}-\d{2}$/.test(v||''))return v+'（具体日期待补充）';
    if(C.bundles[k])return C.bundledValue(r,k)||'待确认';
    if(k==='calcSettings'){const n=C.calculate(r,calcYear,scenario,bonusMode).missing.length;return n?'待补 '+n+' 项':'资料已齐';}
    if(k==='components')return v.map(p=>`${p.name||'未命名'}：${fmt(p.amount,p.frequency==='monthly'?'k':'w')} / ${{monthly:'月',annual:'年',once:'次'}[p.frequency]}${p.terms?'；'+p.terms:''}`).join('\n')+(C.bundledValue(r,'bonusTerms')?'\n'+C.bundledValue(r,'bonusTerms'):'')||'待补充';
    if(k==='contributions')return v.map(p=>`${p.name||'缴费项目'}：个人 ${p.mode==='rate'?show(p.employee)+'%':fmt(p.employee,'k')}，单位 ${p.mode==='rate'?show(p.employer)+'%':fmt(p.employer,'k')}；${p.from||'?'} 至 ${p.to||'?'}`).join('\n')+(C.val(r,'contributionTerms')?'\n'+C.val(r,'contributionTerms'):'')||'待补充';
    if(k==='taxYears')return v.map(p=>`${p.year}：其他收入 ${fmt(p.income)}，全年专项附加扣除 ${fmt(p.annualSpecial)}`).join('\n')||'待补充';
    if(k==='custom')return v.map(p=>`${p.name}：${p.value||'待补充'}`).join('\n')||'添加自定义项目';
    return k==='quotedPackage'?fmt(v):show(v);
  }
  const incomeRows=[['incomeSalary','税前月薪'],['incomeBonus','年度奖金（试算）'],['incomeOther','补贴及其他现金'],['incomeTotal','年度税前合计（试算）']];
  function incomeGroup(p){
    if(isPostdoc(p))return 'incomeOther';
    if(['incomeSalary','incomeBonus','incomeOther'].includes(p.displayGroup))return p.displayGroup;
    if(/补贴|津贴|补助|车补|餐补|房补/.test(p.name))return 'incomeOther';
    if(isMonthly(p))return 'incomeSalary';
    if(isBonus(p))return 'incomeBonus';
    return 'incomeOther';
  }
  function included(r,p){
    if(p.packageIncluded!=null)return p.packageIncluded===true;
    return isBonus(p)||isMonthly(p);
  }
  function incomeSummary(r,k){
    const scenario='target',bonusMode='separate';
    const items=C.val(r,'components').filter(p=>incomeGroup(p)===k&&(k!=='incomeSalary'||included(r,p)));
    const details=items=>items.map(p=>{
      const rule=isBonus(p)&&bonusRule(r,p);
      const formula=rule?.mode==='months'?'按所选月薪 × '+rule.target+' 个月'+(rule.min===null?'':'（'+rule.min+'–'+rule.max+' 个月）'):rule?'按指定金额':'';
      return [p.name+' '+(C.known(p.amount)?p.amount.toLocaleString('zh-CN')+' 元':'待确认'),formula,p.terms?'原说明：'+p.terms:''].filter(Boolean).join(' · ');
    }).join('\n');
    const yuan=n=>n.toLocaleString('zh-CN')+' 元';
    if(k==='incomeSalary'){
      const amount=items.length&&items.every(p=>C.known(p.amount))?yuan(C.money(items.reduce((n,p)=>n+p.amount,0)))+'/月':'待确认';
      return [amount,details(items)];
    }
    if(k==='incomeBonus'){
      const range=bonusRangeText(r,C.val(r,'components'),false);
      const amounts=items.map(p=>{
        const rule=bonusRule(r,p);
        const basis=p.amount===0?(p.name==='利润奖'?'利润奖':''):C.known(rule.max)&&rule.max>0&&rule.target===rule.max?'按上限':rule.mode==='months'&&C.known(rule.target)?rule.target+' 个月':'';
        return (C.known(p.amount)?annualAmount(p.amount)+'元':'待确认')+(basis?' · '+basis:'')+(included(r,p)?'':'（未计入）');
      });
      return [amounts.join('＋')+(range?'\n'+range:'' )||'待确认',details(items)];
    }
    if(k==='incomeOther'){
      const other=items.filter(p=>p.amount!==0);
      const labels={monthly:'/月',annual:'/年',once:'/次'};
      return [other.map(p=>p.name+' '+(C.known(p.amount)?(p.frequency==='annual'?annualAmount(p.amount)+'元':yuan(p.amount)):'待确认')+(labels[p.frequency]||'')+(included(r,p)?'':'（未计入）')).join('\n')||'未录入',details(other)];
    }
    const model=quotedEstimate(r,calcYear);
    const result=model&&C.calculate(model,calcYear,scenario,bonusMode);
    const gross=result?.gross;
    const hasOtherCash=C.known(gross)&&model.cells.components.value.some(p=>incomeGroup(p)==='incomeOther');
    let label=C.known(gross)?annualAmount(gross)+'元':'待确认';
    if(hasOtherCash){
      const core=C.clone(model);
      core.cells.components.value=core.cells.components.value.filter(p=>incomeGroup(p)!=='incomeOther');
      const subtotal=C.calculate(core,calcYear,scenario,bonusMode).gross;
      if(C.known(subtotal)&&subtotal!==gross)label+='\n不含补贴 '+annualAmount(subtotal)+'元';
    }
    return [label,[C.val(r,'packageBasis'),C.known(C.val(r,'quotedPackage'))?'HR 所述年包：'+yuan(C.val(r,'quotedPackage')):''].filter(Boolean).join('\n')];
  }
  function compareCell(r,k){
    const income=k.startsWith('income'),editKey=k;
    if(privateChart&&!['position','city'].includes(k))return '<td><span data-key="'+esc(k)+'">***</span></td>';
    let value,detail;
    if(planLabels[k]){const info=monthlyFees(r,k);value=info.summary||info.error;detail=info.detail;}
    else if(income){[value,detail]=incomeSummary(r,k);}
    else{const c=r.cells[k],compact=c?.compact;value=compact&&C.equal(compact.baseline,c.value)?compact.text:displayValue(r,k);detail=[displayValue(r,k),c?.detail].filter((x,i,a)=>x&&a.indexOf(x)===i).join('\n\n');}
    if(k==='incomeTotal')return '<td style="white-space:pre-line;font-weight:600;color:var(--blue)">'+esc(value)+'</td>';
    const id='tip-'+esc(r.id)+'-'+k,hasDetail=!privateChart&&detail&&detail!==value;
    return '<td><div class="compare-cell"><button class="cell-edit" data-inline="'+esc(r.id)+'" data-key="'+editKey+'">'+esc(value)+'</button>'+(hasDetail?'<button type="button" class="info-trigger" aria-label="查看'+esc(k)+'说明" aria-describedby="'+id+'">i</button><span class="cell-tooltip" role="tooltip" id="'+id+'">'+esc(detail)+'</span>':'')+'</div></td>';
  }
  function renderTable(list){
    const expanded=$('#offer-details')?.open||false;
    const scroller=$('#comparison-table')?.parentElement;
    const scrollTop=scroller?.scrollTop||0,scrollLeft=scroller?.scrollLeft||0;
    let html=salaryOverview(list)+`<details id="offer-details" ${expanded?'open':''}><summary>岗位与报价详情</summary><div class="table-wrap"><table class="compare compact" id="comparison-table" style="--offers:${list.length}"><thead><tr><th>对比项目</th>${list.map(r=>`<th><button class="cell-edit" data-inline="${esc(r.id)}" data-key="company">${esc(title(r))}</button></th>`).join('')}</tr></thead><tbody>`;
    html+='<tr><th scope="row">公开调研</th>'+list.map(r=>{
      const path=C.val(r,'researchPath');
      const url=typeof path==='string'&&/^(?!\/)[^:\\?#\x00-\x1f]+\.html$/i.test(path)?path:null;
      return url ? `<td><a style="color:var(--blue);text-underline-offset:3px" href="${esc(url)}" target="_blank" rel="noopener" aria-label="${esc(title(r))}公开调研">查看调研 ↗</a></td>` : '<td>—</td>';
    }).join('')+'</tr>';
    const row=(k,label)=>`<tr><th>${esc(label)}</th>${list.map(r=>compareCell(r,k)).join('')}</tr>`;
    for(const [name,fields]of C.comparisonGroups){
      const entries=fields.filter(([k])=>k!=='company');
      if(!entries.length)continue;
      html+=`<tr class="section-row"><th colspan="${list.length+1}">${name}</th></tr>`;
      for(const [k,label]of entries){if(k==='components'){for(const [ik,il]of incomeRows)html+=row(ik,il);}else html+=row(k,label);}

    }
    html+=row('custom','自定义比较项')+'</tbody></table></div></details>';
    if(!privateChart)html+='<details id="advanced" '+($('#advanced')?.open?'open':'')+'><summary>逐月测算与假设方案</summary>'+renderCalc()+'</details>';
    $('#content').innerHTML=html;
    const next=$('#comparison-table')?.parentElement;
    if(next){next.scrollTop=scrollTop;next.scrollLeft=scrollLeft;}
  }

  let calcYear=new Date().getFullYear()+1,scenario='target',bonusMode='combined';
  const annualAmount=n=>C.known(n)?Number((n/10000).toFixed(2))+' 万':'—';

  function isPostdoc(p){return /博(?:士)?后.*(?:补贴|补助)/.test(p.name)}
  const isBonus=p=>!isPostdoc(p)&&p.frequency==='annual'&&p.kind==='variable';

  const planLabels={socialPlan:'社保',housingPlan:'住房公积金'};
  const isMonthly=p=>p.frequency==='monthly'&&['fixed','variable'].includes(p.kind);
  const yuan=n=>C.known(n)?n.toLocaleString('zh-CN',{maximumFractionDigits:2})+' 元':'待填写';
  function defaultIds(r,items){
    const monthly=items.filter(isMonthly);
    const first=monthly.find(p=>/基本工资|底薪|base/i.test(p.name))||monthly[0];
    return first?[first.id]:[];
  }
  function monthlyBase(r,items,ids=defaultIds(r,items)){
    if(!Array.isArray(ids)||!ids.length||new Set(ids).size!==ids.length)return null;
    const selected=items.filter(p=>isMonthly(p)&&ids.includes(p.id));
    return selected.length===ids.length&&selected.every(p=>C.known(p.amount))?C.money(selected.reduce((s,p)=>s+p.amount,0)):null;
  }
  function checkList(name,items,ids){
    return items.filter(isMonthly).map(p=>'<label class="pay-choice"><input type="checkbox" name="'+name+'" value="'+esc(p.id)+'" '+(ids.includes(p.id)?'checked':'')+'><span>'+esc(p.name||'未命名月薪')+'</span><strong>'+yuan(p.amount)+'</strong></label>').join('')||'<p class="help">请先在税前月薪中添加月度收入。</p>';
  }
  const checkedIds=name=>Array.from($('#editForm').querySelectorAll('input[name="'+name+'"]:checked'),el=>el.value);
  function cityPolicy(r){
    const city=String(C.val(r,'city')||'').trim();
    if(/^(深圳|惠州)/.test(city)){
      const sz=city.startsWith('深圳'),minimum=sz?2700:2040;
      const presets=C.localFees(city,calcYear);
      if(!presets.length)return null;
      const fees=presets.filter(p=>p.category==='social').map(p=>[p.name,p.category,p.employee,p.employer,0,p.deduct,[p.min,p.max]]);
      const unemployment=fees.find(f=>f[0]==='失业')[6],housing=presets.find(p=>p.category==='housing');
      const sources=['https://guangdong.chinatax.gov.cn/gdsw/ssfggds/2026-10/08/content_b40dcb7bf605411fbb12e0f81281dc6b.shtml',...(sz?['https://hsa.sz.gov.cn/fzlm/znts/cnyc/content/post_13091472.html','https://m.bendibao.com/mip/bsy616048.html','https://www.sz.gov.cn/hdjl/ywzsk/jsj/zfgjj/content/post_12893587.html']:['https://guangdong.chinatax.gov.cn/gdsw/hzsw_gkwj/2026-12/02/content_15025e1892324408a86c36309bcd0352.shtml','https://rsj.huizhou.gov.cn/ywzt/shbz/sbtzgg/content/post_5808153.html','https://m12333.cn/policy/swbfa.html'])];
      return {city:sz?'深圳':'惠州',minimum,socialPlan:unemployment,housingPlan:[housing.min,housing.max],fees,round:Math.round,sources,split:true};
    }
    if(city.startsWith('北京'))return {city:'北京',minimum:2540,socialPlan:[7270,36348],housingPlan:[2540,36348],fees:beijingFees,round:Math.round,sources:beijingSources};
    if(city.startsWith('重庆')){
      const minimum=/城口|丰都|垫江|忠县|云阳|奉节|巫山|巫溪|石柱|秀山|酉阳|彭水/.test(city)?2200:2330;
      const cq=chongqing;
      return {city:'重庆',minimum,socialPlan:[4553,22765],housingPlan:[minimum,31393],fees:cq.fees,round:C.money,sources:cq.sources};
    }
    return null;
  }
  function planFor(r,k){
    const saved=C.val(r,k);
    if(saved)return saved;
    const items=C.val(r,'components');
    const old=C.val(r,'contributions').find(p=>p.category==='housing'&&p.mode==='rate');
    const plan={mode:'items',ids:defaultIds(r,items),custom:null};
    if(k==='housingPlan')Object.assign(plan,{employee:old?.employee??null,employer:old?.employer??null});
    return plan;
  }
  function monthlyFees(r,k,plan=planFor(r,k)){
    const policy=cityPolicy(r),housing=k==='housingPlan';
    if(!policy)return {error:'请在工作城市填写北京、重庆、深圳或惠州，其他城市暂未配置缴费标准'};
    const [low,high]=policy[k];
    const requested=plan.mode==='minimum'?policy.minimum:plan.mode==='custom'?plan.custom:monthlyBase(r,C.val(r,'components'),plan.ids);
    if(!C.known(requested)||requested<0)return {error:plan.mode==='items'?'请勾选有效月薪项，并填写对应金额':'请填写有效的自定义月基数'};
    const base=Math.min(high,Math.max(low,requested));
    if(housing){
      if(![plan.employee,plan.employer].every(n=>C.known(n)&&n>=5&&n<=12))return {error:'个人和单位比例均须在 5% 至 12% 之间'};
      if(policy.city==='深圳'&&![plan.employee,plan.employer].every(Number.isInteger))return {error:'深圳缴存比例按整数百分比填写'};
      if(policy.city==='北京'&&(!Number.isInteger(plan.employee)||plan.employee!==plan.employer))return {error:'北京常规缴存要求个人和单位比例相同，且为整数'};
    }
    const rates=housing?[['住房公积金','housing',plan.employee,plan.employer]]:policy.fees;
    const round=housing?policy.round:C.money;
    const fees=rates.map(([name,category,personal,company,fixed=0,deduct=true,limits],i)=>{const applied=limits?Math.max(limits[0],Math.min(limits[1],requested)):base;return {
      ...C.contribution(),id:k+'-'+i,name,category,deduct,source:policy.sources.join(' · '),
      employee:round(applied*personal/100+fixed),employer:C.known(company)?round(applied*company/100):null,applied
    }});
    const personal=C.money(fees.reduce((s,p)=>s+p.employee,0));
    const company=C.money(fees.reduce((s,p)=>s+(p.employer??0),0));
    const source=plan.mode==='minimum'?'最低工资':plan.mode==='custom'?'自定义':C.val(r,'components').filter(p=>plan.ids.includes(p.id)).map(p=>p.name).join(' + ');
    if(policy.split&&!housing)return {fees,summary:'个人 '+yuan(personal)+'\n基数按险种核定',detail:source+' · 按险种分别核定\n'+fees.map((p,i)=>p.name+' '+p.applied+' × '+rates[i][2]+'% = '+p.employee+' 元').join('\n')};
    const summary='个人 '+yuan(personal)+'\n基数 '+yuan(base)+(housing?'\n个人 '+plan.employee+'% · 单位 '+plan.employer+'%':'');
    const detail=source+' '+yuan(requested)+' → 缴费基数 '+yuan(base)+'\n个人 '+yuan(personal)+' / 单位 '+yuan(company)+(housing?' · 每月合计 '+yuan(C.money(personal+company)):'（未含工伤）');
    return {fees,summary,detail};
  }
  function readPlan(){
    const f=$('#editForm'),mode=f.elements.planMode.value;
    const plan={mode,ids:checkedIds('planItems'),custom:read(f,'planCustom','number')};
    if(editAction==='housingPlan')for(const k of ['employee','employer'])plan[k]=read(f,k,'number');
    return plan;
  }
  function previewPlan(){
    const plan=readPlan(),result=monthlyFees(editable(),editAction,plan);
    $('#planItems').hidden=plan.mode!=='items';
    $('#planCustom').hidden=plan.mode!=='custom';
    $('#planCustom input').disabled=plan.mode!=='custom';
    $('#planPreview').textContent=result.error||result.detail;
    $('#planPreview').classList.toggle('plan-error',!!result.error);
    $('#planBreakdown').textContent=result.fees&&editAction==='socialPlan'?result.fees.filter(p=>p.employee>0).map(p=>p.name+' '+yuan(p.employee)).join(' · '):'';
  }
  function openPlan(r,k){
    const policy=cityPolicy(r),plan=planFor(r,k);
    $('#editTitle').textContent=planLabels[k]+' · '+title(r);
    const rates=k==='housingPlan'?'<div class="edit-grid">'+['employee','employer'].map((name,i)=>'<label>'+(i?'单位':'个人')+'缴存比例<span class="money-input"><input type="number" min="5" max="12" step="'+(policy?.city==='北京'?1:'any')+'" name="'+name+'" required value="'+(C.known(plan[name])?plan[name]:'')+'"><span>%</span></span></label>').join('')+'</div>':'';
    const help=policy?policy.city+' · 月最低工资 '+yuan(policy.minimum)+' · '+(policy.split&&k==='socialPlan'?policy.fees.map(f=>f[0]+' '+f[6].join('–')+' 元 × '+f[2]+'%').join('，'):'基数范围 '+policy[k].map(yuan).join(' – '))+'。深圳医保使用 2027 年标准，其他项目沿用 2026 年底标准。'+(policy.city==='重庆'?'按工作城市中的区县识别最低工资，未注明时按主城区试算。':''):'';
    const policyLinks=policy?.split?policy.sources.map((url,i)=>[['养老','医保','失业','公积金'][i],url]):policy?.city==='北京'?[
      ['最低工资','https://www.beijing.gov.cn/fwcj/jiage/jiuyefuwu1/65c1ebac11a82834a8639643.html'],
      ['社保基数','https://rsj.beijing.gov.cn/xxgk/2024zcwj/202608/t20260821_4831461.html'],
      ['公积金基数','https://gjj.beijing.gov.cn/web/zwgk61/2024zcwj/436433461/744103382/index.html'],
      ['缴存比例','https://gjj.beijing.gov.cn/web/zwgk61/zxzt/zzxzjcbl/10957366/index.html']
    ]:policy?[
      ['最低工资','https://admin.cq.gov.cn/ywdt/jrcq/202501/t20250102_14038331.html'],
      ['社保基数',policy.sources[0]],['公积金基数',policy.sources[1]],['缴存比例','https://www.cqgjj.cn/zwgk/ywzn/gjjhczn/3085.htm']
    ]:[];
    const links=policyLinks.map(([text,url])=>'<a target="_blank" rel="noopener noreferrer" href="'+esc(url)+'">'+text+'</a>').join(' · ');
    $('#editBody').innerHTML='<p class="help">'+help+'</p><label>缴费基数'+input('planMode',plan.mode,'minimum|最低工资,items|勾选月薪收入项,custom|自定义')+'</label>'+
      '<div id="planItems">'+checkList('planItems',C.val(r,'components'),plan.ids)+'</div>'+
      '<div id="planCustom"><label>自定义月基数（元）'+input('planCustom',plan.custom,'number')+'</label></div>'+rates+
      '<div id="planPreview" role="status"></div><p id="planBreakdown" class="help"></p>'+
      '<p class="help">最低工资和自定义金额用于比较不同假设，实际申报以适用的工资口径为准。</p>'+
      '<details><summary>政策来源与原缴费约定</summary><p>'+links+'</p><p class="help">'+esc(C.val(r,'contributionTerms')||'暂无')+'</p><button type="button" id="legacyFees" class="quiet">编辑原始记录</button><p class="help">原始记录保留供核对，年度图表使用上方设置。</p></details>';
    previewPlan();
  }
  $('#editBody').addEventListener('input',()=>{if(planLabels[editAction])previewPlan();});
  function validateSelections(r,items){
    for(const k of Object.keys(planLabels)){
      const plan=C.val(r,k);
      if(plan?.mode==='items'&&!C.known(monthlyBase(r,items,plan.ids)))throw Error('请先调整'+planLabels[k]+'勾选的月薪项，再移除或清空对应收入');
    }
    for(const p of items)if(p.bonus?.mode==='months'&&!C.known(monthlyBase(r,items,p.bonus.ids)))throw Error('请为年终奖勾选已填写金额的月薪项');
  }
  function bonusRule(r,p){
    if(p.bonus)return p.bonus;
    return {mode:'money',target:p.amount,min:null,max:null};
  }
  function bonusYuan(rule,n,base){
    if(n===null)return null;
    if(rule.mode==='money')return n;
    return C.known(base)?C.money(n*base):null;
  }
  function bonusRangeText(offer,payments,hasSubsidy){

    return payments.filter(isBonus).map(p=>{
      if(p.bonusRange&&!p.bonus)return '（'+p.bonusRange+'）';
      const rule=bonusRule(offer,p),base=monthlyBase(offer,C.val(offer,'components'),rule.ids);
      const range=[rule.min,rule.max].map(n=>bonusYuan(rule,n,base));
      return range.every(C.known)?'（'+(hasSubsidy?'其中奖金 ':'')+range.map(n=>Number((n/10000).toFixed(6))).join('–')+' 万元）':'';
    }).join('');
  }
  let privateChart=false;
  try { privateChart=localStorage.getItem(key+':private-chart')==='true'; } catch {}
  function salaryOverview(list){
    const scenario='target',bonusMode='separate';
    const total=row=>C.known(row.net)&&C.known(row.housing)?C.money(row.net+row.housing):-Infinity;
    const rows=list.map(offer=>{
      const model=quotedEstimate(offer,calcYear);
      const result=model?C.calculate(model,calcYear,scenario,bonusMode):null;
      const net=result?.net;
      const housing=C.known(result?.housingPersonal)&&C.known(result?.housingEmployer)?C.money(result.housingPersonal+result.housingEmployer):null;
      if(!result||result.blocked)return {offer,net,housing,gross:result?.gross??C.val(offer,'quotedPackage')};

      const payments=C.val(model,'components');
      const partial=keys=>{
        const copy=C.clone(model);
        copy.cells.components.value=payments.filter(p=>keys.includes(incomeGroup(p)));
        return C.calculate(copy,calcYear,scenario,bonusMode);
      };
      const salary=partial(['incomeSalary']);
      const plusBonus=partial(['incomeSalary','incomeBonus']);
      if(salary.blocked||plusBonus.blocked)return {offer,net,housing,gross:result.gross};
      const bonus=C.money(plusBonus.gross-salary.gross),other=C.money(result.gross-plusBonus.gross);
      const parts=[['cash','月薪到账',salary.net],['bonus','年度奖金到账',C.money(plusBonus.net-salary.net)],['other','补贴及其他现金到账',C.money(net-plusBonus.net)],['housing','双边公积金',housing]];
      const labels=['税前月薪 '+incomeSummary(offer,'incomeSalary')[0].replace(/\/月$/,'')];
      if(payments.some(p=>incomeGroup(p)==='incomeBonus'))labels.push((payments.some(p=>p.name==='利润奖')?'利润奖 ':'年终奖 ')+annualAmount(bonus)+'元'+bonusRangeText(offer,payments,false));
      else if(C.val(offer,'components').some(p=>isBonus(p)&&!included(offer,p)))labels.push((C.val(offer,'components').some(p=>p.name==='利润奖')?'利润奖':'年终奖')+(bonusRangeText(offer,C.val(offer,'components'),false)||'待定')+' · 未计入');
      const extras=payments.filter(p=>incomeGroup(p)==='incomeOther');
      if(extras.length)labels.push((extras.length===1?extras[0].name:'补贴及其他现金')+' '+annualAmount(other)+'元');
      return {offer,net,housing,gross:result.gross,parts,labels};
    }).sort((a,b)=>total(b)-total(a));
    const scale=Math.max(1,...rows.map(row=>Math.max(0,row.net??0)+(row.housing??0)));
    const minimum={};
    for(const field of ['net','housing','gross']){
      minimum[field]=Math.min(...rows.map(row=>row[field]).filter(C.known));
    }
    function chartAmount(value,field){
      if(!privateChart||!C.known(value))return annualAmount(value);
      const difference=Math.round((value-minimum[field])/10000);
      const base={net:'A',housing:'B',gross:'C'}[field];
      return difference>0?base+'+'+difference:base;
    }
    return `<section id="salary-analysis"  aria-labelledby="salary-heading">
      <div class="salary-header"><h2 id="salary-heading">年度薪酬对比</h2><button type="button" class="quiet small" id="chartMode" aria-pressed="${privateChart}" aria-label="切换保密模式">模式：${privateChart?'保密':'公开'}</button></div>
      <p class="salary-caption">${calcYear} 完整年度试算 · 按税后到账与双边公积金合计降序 · ${privateChart?'单位：万元。A、B、C 分别代表税后到账、双边公积金、税前总额的列内最低值，差额四舍五入到整数':'按转正月薪 × 12，年终奖单独计税。缴费采用已录明细或城市预设。假设居民、无其他收入与额外扣除，政策延用仅供试算。'}</p>
      <ul class="salary-list">${rows.map(({offer,net,housing,gross,parts=[],labels=[]})=>`<li class="salary-row">
        <div class="salary-company"><h3>${esc(title(offer))}</h3><div class="salary-position">${esc(C.val(offer,'position')||'')}</div><small>${esc(C.val(offer,'city')||'')}</small></div>
        <div class="salary-chart"><div class="salary-track" role="img" aria-label="${privateChart?'收入构成':esc(parts.map(([,name,n])=>name+' '+annualAmount(n)).join('，')||'待测算')}">${parts.map(([cls,name,n])=>'<span class="salary-segment salary-'+cls+'" '+(privateChart?'':'title="'+name+' '+C.money(n).toLocaleString('zh-CN')+' 元"')+' style="width:'+Math.max(0,n??0)/scale*100+'%"></span>').join('')}</div>
        ${!privateChart&&labels.length?'<div class="salary-breakdown" aria-label="税前收入构成">'+labels.map(label=>'<span>'+esc(label)+'</span>').join('')+'</div>':''}</div>
        <div class="salary-values"><span><strong>${chartAmount(net,'net')}</strong><small>税后到账</small></span><span><strong>${chartAmount(housing,'housing')}</strong><small>双边公积金</small></span><span class="salary-gross">${chartAmount(gross,'gross')}<small>税前总额</small></span></div>
      </li>`).join('')}</ul>
      <div class="salary-key" aria-hidden="true"><span><i class="salary-cash"></i>月薪到账</span><span><i class="salary-bonus"></i>年度奖金到账</span><span><i class="salary-other"></i>补贴及其他现金到账</span><span><i class="salary-housing"></i>双边公积金</span></div>
    </section>`;
  }

  const beijingFees=[
    ['养老保险','social',8,16],['医疗保险（含生育）','social',2,9.8,3],
    ['失业保险','social',0.5,0.5],['工伤保险','social',0,null]
  ];
  const beijingSources=[
    'https://rsj.beijing.gov.cn/xxgk/2024zcjd/202608/t20260821_4831476.html',
    'https://www.beijing.gov.cn/zhengce/zhengcefagui/202608/t20260824_4834975.html',
    'https://sw.beijing.gov.cn/zwxx/swxx/202605/P020260512520283489932.pdf#page=122'
  ];
  const chongqing={
      fees:[['养老保险','social',8,16],['医疗保险（含生育）','social',2,8.35],['失业保险','social',0.5,0.5],['工伤保险','social',0,null],['大额医疗','social',0,1.5,5],['长期护理保险','social',0.15,0.15,0,false]],
      sources:['https://chinajob.mohrss.gov.cn/h5/c/2026-11-16/642272.shtml','https://public.ciicbj.cn/hrlib/kb/template/2026/08/26/01m0yvstyp3vd9bcgtyh1kr9br.pdf','https://ylbzj.cq.gov.cn/igixmj/xjgk/202601/tGovMsgBox_1100403.html','https://www.nhsa.gov.cn/art/2026/9/7/art_14_22040.html'],
  };
  function quotedEstimate(r,year){
    if(!C.val(r,'components').length)return null;
    const model=C.clone(r);
    const put=(key,value)=>{model.cells[key]={...model.cells[key],value};};
    const start=year+'-01', end=year+'-12';
    for(const [key,value] of Object.entries({start,resident:true,inventoryComplete:true,contributionsComplete:true,trialMonths:0,trialFactor:1,firstMonthFactor:1,firstEmployment:false,deduction:0,otherDeduction:0,bonusEligible:true,policyThrough:'2026-12',policyNote:'城市预设试算'}))put(key,value);
    const selected=C.val(r,'components').filter(p=>included(r,p));
    if(!selected.length)return null;
    put('components',selected.map(p=>({...p,from:'',to:'',prorate:false,payMonth:p.frequency==='annual'?12:null,tax:!isPostdoc(p)&&isBonus(p)?'bonus':'wage'})));
    if(C.val(r,'socialPlan')||C.val(r,'housingPlan')||C.val(r,'contributionsComplete')!==true){
      const plans=Object.keys(planLabels).map(k=>monthlyFees(r,k));
      put('contributionsComplete',plans.every(x=>!x.error));
      put('contributions',plans.flatMap(x=>x.fees||[]).map(p=>({...p,from:start,to:end})));
    }
    put('taxYears',[{year,income:0,deduction:0,withheld:0,annualSpecial:0,bonusUsed:false}]);
    return model;
  }

  function renderCalc(){const r=editable();const result=C.calculate(r,calcYear,scenario,bonusMode);const begin=C.startMonth(C.val(r,'start'));const idx=C.monthIndex(begin);const results=idx===null?[]:[C.calculate(r,Math.floor(idx/12),scenario,bonusMode),C.calculate(r,Math.floor(idx/12)+1,scenario,bonusMode)];const window=idx===null?null:C.windowSummary(results,begin,C.monthString(idx+11));
    const fixed=C.calculate(r,calcYear,'fixed',bonusMode),other=C.calculate(r,calcYear,scenario,bonusMode==='combined'?'separate':'combined');
    let html=`<div class="controls">${recordSelect()}<label>年份 <input id="calcYear" type="number" min="2023" max="2100" value="${calcYear}" style="width:100px"></label><select id="scenario"><option value="target" ${scenario==='target'?'selected':''}>目标现金：包含浮动与一次性</option><option value="fixed" ${scenario==='fixed'?'selected':''}>固定现金：只计固定项目</option></select><select id="bonusMode"><option value="combined" ${bonusMode==='combined'?'selected':''}>奖金并入综合所得</option><option value="separate" ${bonusMode==='separate'?'selected':''}>合格全年奖单独计税</option></select></div>`;
    html+=`<div class="notice">${draft?'正在试算：修改不会写入真实报价。':'当前真实报价；可复制为假设方案，比较谈薪调整效果。'} <button id="startDraft" class="quiet small">${draft?'重新复制当前报价':'建立假设试算'}</button> ${draft?'<button id="discardDraft" class="quiet small">退出试算</button><button id="commitDraft" class="quiet small">对方已确认，更新报价</button>':''}</div><div class="actions">${fieldButton('components','调整收入组成')}${fieldButton('contributions','调整缴费')}${fieldButton('taxYears','年度背景')}${fieldButton('calcSettings','测算条件')}</div>`;
    if(result.blocked)html+=`<details class="warning"><summary>税后测算还需 ${result.missing.length} 项资料 · 查看待补清单</summary><ul>${result.missing.map(x=>'<li>'+esc(x)+'</li>').join('')}</ul></details>`;
    html+=`<div class="calc-cards">${[['本年预计到账',result.net],['年度汇算后现金',result.finalNet],['公积金账户新增',C.known(result.housingEmployer)&&C.known(result.housingPersonal)?result.housingPersonal+result.housingEmployer:null]].map(([t,n])=>`<div class="stat"><span>${t}</span><strong>${fmt(n)}</strong></div>`).join('')}</div>`;
    if(result.hypothetical)html+='<p class="help">规则延用试算：所选期间尚有政策待核实，详见计算依据。</p>';
    html+=salaryCharts(r,result,fixed);
    html+=`<details><summary>首年、扣款与年度汇算明细</summary><div class="detail-metrics">${[['入职前12个月税前',window?.gross],['入职前12个月到账',window?.net],['个人社保及公积金',result.employee],['全年预扣税',result.withheld],['预计退税（负数为补税）',result.adjustment]].map(([t,n])=>`<p>${t}<strong>${fmt(n)}</strong></p>`).join('')}</div><p class="help">前12个月从入职月起算；所选年度按实际发放月份统计。月到账可能随预扣税变化。</p></details>`;
    if(draft){const real=C.calculate(current(),calcYear,scenario,bonusMode);html+=`<p class="notice">相较真实报价：税前差额 ${fmt(C.known(result.gross)&&C.known(real.gross)?result.gross-real.gross:null)}；到账差额 ${fmt(result.net!==null&&real.net!==null?result.net-real.net:null)}</p>`;}
    html+=`<details><summary>另一种奖金计税方式</summary><p>${bonusMode==='combined'?'单独计税':'并入综合所得'}：全年个税 ${fmt(other.finalTax)}，汇算后现金 ${fmt(other.finalNet)}</p><p>${other.missing.map(esc).join('；')}</p><p class="help">只在资格、发放年度和个人全年背景完整时比较。当前已核实单独计税政策至 2027 年底。</p></details>`;
    html+=`<details><summary>计算依据与假设</summary><p>月到账＝本月现金收入－个人缴费－本月预扣税；固定／目标方案分别计算。公积金账户新增另列。</p><p>综合所得按年度税率累计预扣；汇算使用全年扣除与年度背景。跨年窗口相加各年实际预扣后的月到账，不把两年收入合并计税。</p><ul>${result.warnings.map(x=>`<li>${esc(x)}</li>`).join('')}</ul><p>政策来源：<a href="https://www.chinatax.gov.cn/n810341/n810760/c3959585/content.html" target="_blank" rel="noopener">工资预扣</a> · <a href="https://fgk.chinatax.gov.cn/zcfgk/c102416/c5211524/content.html" target="_blank" rel="noopener">全年一次性奖金</a></p></details>`;
    html+='<details><summary>逐月数值明细</summary><div class="table-wrap"><table><thead><tr><th>发放月</th><th>税前现金</th><th>个人缴费</th><th>预扣税</th><th>预计到账</th><th>公积金个人</th><th>公积金单位</th></tr></thead><tbody>'+result.rows.map(x=>`<tr><td>${x.month}</td>${[x.gross,x.employee,result.blocked?null:x.tax,result.blocked?null:x.net,x.housingPersonal,x.housingEmployer].map(n=>`<td class="numbers">${fmt(n,'k')}</td>`).join('')}</tr>`).join('')+'</tbody></table></div></details>';
    return html;
  }
  const partNames=['月薪到账','年终奖到账','补贴及其他现金到账','双边公积金'];
  function cashParts(offer,result,housing){
    if(result.blocked)return [];
    const subtotal=groups=>{
      const copy={...offer,cells:{...offer.cells,components:{...offer.cells.components}}};
      copy.cells.components.value=C.val(offer,'components').filter(p=>groups.includes(incomeGroup(p)));
      return C.calculate(copy,calcYear,scenario,bonusMode).net;
    };
    const salary=subtotal(['incomeSalary']),withBonus=subtotal(['incomeSalary','incomeBonus']);
    if(!C.known(salary)||!C.known(withBonus))return [];
    return [salary,C.money(withBonus-salary),C.money(result.net-withBonus),housing];
  }
  function salaryCharts(r,result,fixed){
    const target=C.calculate(r,calcYear,'target',bonusMode);
    const onceRecord=C.clone(r);onceRecord.cells.components.value=onceRecord.cells.components.value.filter(p=>p.kind==='once');
    const once=C.calculate(onceRecord,calcYear,'target',bonusMode).gross;
    const variable=C.known(target.gross)&&C.known(fixed.gross)&&C.known(once)?C.money(target.gross-fixed.gross-once):null;
    const parts=[['固定现金',fixed.gross,'fixed'],['浮动现金',variable,'variable'],['一次性现金',once,'once']].map(([label,n,kind])=>[label,C.val(r,'components').some(p=>p.kind===kind&&!C.known(p.amount))?null:n,kind]);
    let html='<div class="chart-grid"><section class="chart-panel"><h3>这一年的钱从哪里来</h3><p class="help">目标现金 · '+calcYear+' 年'+(target.blocked?' · 已录小计':'')+'</p>';
    if(C.known(target.gross)&&target.gross>0&&parts.every(p=>C.known(p[1])&&p[1]>=0))html+='<div class="stack" role="img" aria-label="'+esc(parts.map(p=>p[0]+fmt(p[1])).join('，'))+'">'+parts.map(([label,n,cls])=>`<span class="${cls}" style="width:${n/target.gross*100}%" title="${label} ${fmt(n)}"></span>`).join('')+'</div>';
    else html+='<p class="chart-empty">'+(target.gross===0?'本年已录现金为 0':'填写收入项目后显示构成')+'</p>';
    html+='<div class="legend">'+parts.map(([label,n,cls])=>`<p><i class="${cls}"></i>${label}<strong>${fmt(n)}</strong></p>`).join('')+'</div><p class="help">股权与报销单列；浮动部分按录入金额兑现。</p></section>';
    const net=!result.blocked, values=result.rows.map(x=>net?x.net:x.gross), finite=values.filter(C.known);
    html+='<section class="chart-panel"><h3>'+ (net?'每个月能到账多少':'逐月税前现金')+'</h3><p class="help">'+(net?'按实际预扣后的现金流':'税后条件待补齐，先展示已录税前小计')+' · '+calcYear+' 年</p>';
    if(finite.length){
      const lo=Math.min(0,...finite),hi=Math.max(1,...finite),y=v=>150-(v-lo)/(hi-lo)*120,zero=y(0);
      html+=`<svg class="monthly-chart" viewBox="0 0 600 190" role="img" aria-label="${esc(result.rows.map((x,i)=>x.month+' '+fmt(values[i],'k')).join('；'))}"><text x="0" y="15">${esc(fmt(hi,'k'))}</text><line x1="0" x2="600" y1="${zero}" y2="${zero}" stroke="#9ba9a8"/>`;
      result.rows.forEach((x,i)=>{const n=values[i],px=10+i*49;if(C.known(n))html+=`<rect x="${px}" y="${Math.min(y(n),zero)}" width="28" height="${Math.max(1,Math.abs(y(n)-zero))}" rx="3" fill="${n<0?'#b35a48':'#287b70'}"><title>${x.month}：${fmt(n,'k')}</title></rect>`;html+=`<text x="${px+14}" y="174" text-anchor="middle">${i+1}月</text>`;});
      html+='</svg>';
    }else html+='<p class="chart-empty">填写入职日期与收入后显示逐月图</p>';
    html+='</section></div>';
    const labels=['税后到账','双边公积金','税前总额'];
    const compare=records().map(offer=>{
      const result=C.calculate(offer,calcYear,scenario,bonusMode);
      const housing=C.known(result.housingPersonal)&&C.known(result.housingEmployer)?C.money(result.housingPersonal+result.housingEmployer):null;
      return {offer,result,parts:cashParts(offer,result,housing),amounts:[result.blocked?null:result.net,result.blocked?null:housing,result.gross]};
    });
    const total=({amounts:[net,housing]})=>C.known(net)&&C.known(housing)?C.money(net+housing):-Infinity;
    compare.sort((a,b)=>total(b)-total(a));
    if(compare.length>0){
      const max=Math.max(1,...compare.map(x=>x.parts.reduce((s,n)=>s+Math.max(0,n??0),0)));
      const minima=labels.map((_,i)=>Math.min(...compare.map(x=>x.amounts[i]).filter(C.known)));
      const chartAmount=(n,i)=>{
        if(!privateChart||!C.known(n))return fmt(n);
        const diff=Math.round((n-minima[i])/10000);
        return 'ABC'[i]+(diff?'+'+diff:'');
      };
      html+=`<section class="chart-panel"><div class="offer-chart-header"><h3>各机会年度现金对比</h3><button type="button" data-mode="private" class="quiet small" aria-label="切换保密模式" aria-pressed="${privateChart}">模式：${privateChart?'保密':'公开'}</button></div><p class="help">按税后到账与双边公积金合计降序，资料不全的机会排在末尾。${privateChart?'单位：万元。A、B、C 分别代表税后到账、双边公积金、税前总额的列内最低值，差额四舍五入到整数。':'按月薪、年终奖、其他现金依次加入后的到账增量绘制，公积金另列。条件未齐时仅列已录税前小计。'}</p><div class="cash-key">${partNames.map((name,i)=>'<span><i class="cash-part part-'+i+'"></i>'+name+'</span>').join('')}</div><div class="offer-bars">`;
      for(const {offer,result,amounts,parts} of compare){
        const extras=(C.val(offer,'components')||[]).filter(p=>(scenario!=='fixed'||p.kind==='fixed')&&(incomeGroup(p)!=='incomeSalary'||p.packageIncluded===false)&&!['equity','reimbursement'].includes(p.kind)&&(!p.from||p.from.slice(0,4)<=calcYear)&&(!p.to||p.to.slice(0,4)>=calcYear));
        const extraNotes=extras.map(p=>`<small>${esc(p.name||'其他收入')} ${p.frequency==='monthly'?fmt(p.amount,'k')+'/月':fmt(p.amount)}${p.bonusRange?`（${esc(p.bonusRange)}）`:''}${p.packageIncluded===false?'（未计入）':''}</small>`).join('');
        html+=`<div class="offer-bar"><span class="offer-company">${esc(title(offer))}<small>${esc(C.val(offer,'position'))}</small><small>${esc(C.val(offer,'city'))}</small></span><div class="offer-plot"><div class="offer-track">${parts.map((n,i)=>'<i class="cash-part part-'+i+'" style="width:'+Math.max(0,n??0)/max*100+'%"'+(privateChart?'':' title="'+partNames[i]+' '+yuan(n)+'"')+'></i>').join('')}</div>${privateChart?'':`<small>税前月薪 ${esc(incomeSummary(offer,'incomeSalary')[0])}</small>${extraNotes}`}</div>${amounts.map((n,i)=>`<strong>${chartAmount(n,i)}<small>${labels[i]}</small></strong>`).join('')}</div>`;

      }
      html+='</div></section>';
    }
    return html;
  }
  const schemas={
    components:[['name','项目名'],['kind','收入性质','fixed|固定,variable|浮动,once|一次性,equity|股权（单列）,reimbursement|报销（单列）'],['amount','每次金额','incomeMoney'],['packageIncluded','计入薪酬试算（留空沿用原规则）','boolean'],['displayGroup','展示分组','|自动,incomeSalary|税前月薪,incomeBonus|税前年终奖,incomeOther|补贴及其他现金'],['bonusRange','奖金范围说明（未设置计算规则时显示）'],['frequency','发放频次','monthly|每月,annual|每年,once|一次'],['from','开始月（留空沿用入职月）；一次性需填','month'],['to','结束月（周期项目）','month'],['payMonth','年度项目发放月 1–12','number'],['tax','计税处理','wage|工资综合所得,bonus|符合条件的全年一次性奖,exempt|有依据免税,unknown|待核实'],['trial','月项目参与试用期折扣','boolean'],['terms','发放、首年折算、返还条件'],['source','免税适用依据']],
    contributions:[['name','险种／项目名'],['category','类别','social|社会保险,housing|公积金,annuity|企业年金／其他'],['mode','输入方式','amount|直接填月缴额,rate|基数与比例'],['employee','个人','fee'],['employer','单位','fee'],['base','申报基数（比例模式）','money'],['min','基数下限（比例模式）','money'],['max','基数上限（比例模式）','money'],['fixed','个人额外固定费用','money'],['rounding','取整','cent|分,yuan|元'],['from','缴费开始月','month'],['to','缴费结束／政策有效月','month'],['deduct','个人部分已确认可税前扣除','boolean'],['source','缴费地、政策来源与核验日']],
    taxYears:[['year','年度','number'],['income','其他综合所得收入额（非应纳税所得额；无则0）','annualMoney'],['deduction','其他所得允许扣除（不含6w及本表已计扣除）','annualMoney'],['withheld','其他所得已预扣税（无则0）','annualMoney'],['annualSpecial','全年专项附加扣除（含未就业月份，按实际资格）','annualMoney'],['bonusUsed','其他单位已用本年奖金单独计税','boolean'],['source','依据与年度假设']],
    custom:[['name','比较项'],['value','内容'],['source','出处／确认程度']]
  };
  const rowType=(type,row)=>type==='incomeMoney'?(row.frequency==='monthly'?'money':'annualMoney'):type==='fee'?(row.mode==='rate'?'number':'money'):type;
  const fieldType=(key,type)=>key==='quotedPackage'?'annualMoney':['deduction','otherDeduction'].includes(key)?'money':type;
  function input(name,value,type){if(type==='money'||type==='annualMoney'){const annual=type==='annualMoney',scale=annual?10000:1000,unit=annual?'w':'k';return `<span class="money-input"><input name="${name}" type="number" step="${annual?0.000001:0.00001}" min="0" value="${C.known(value)?value/scale:''}" aria-label="金额（${annual?'万元':'千元'}）"><span>${unit}</span></span>`;}if(type==='boolean')return `<select name="${name}"><option value="">待确认</option><option value="true" ${value===true?'selected':''}>是</option><option value="false" ${value===false?'selected':''}>否</option></select>`;
    if(type?.includes('|'))return `<select name="${name}">${type.split(',').map(x=>{const [v,t]=x.split('|');return `<option value="${v}" ${v===value?'selected':''}>${t}</option>`;}).join('')}</select>`;
    if(type==='number'||type==='month'||type==='date')return `<input name="${name}" type="${type}" ${type==='number'?'step="any" min="0"':''} value="${esc(value)}">`;
    return `<textarea name="${name}">${esc(value)}</textarea>`;}
  function read(form,name,type){const value=form.elements.namedItem(name).value;return type==='money'||type==='annualMoney'?(value===''?null:C.money(Number(value)*(type==='annualMoney'?10000:1000))):type==='number'?(value===''?null:Number(value)):type==='boolean'?(value===''?null:value==='true'):value;}
  let editRows=[];

  const bonusKeys=['target','min','max'];
  function bonusInputs(i,rule){
    const months=rule.mode==='months';
    const unit=months?'个月':'万元';
    return '<label>计奖方式'+input(i+'_basis',rule.mode,'money|指定金额,months|指定月数')+'</label>'+
      (months?'<fieldset class="base-choice"><legend>计奖基数 · 勾选月薪收入项</legend>'+checkList(i+'_baseId',editRows,rule.ids??defaultIds(editable(),editRows))+'</fieldset>':'')+
      bonusKeys.map((k,j)=>'<label>'+['标准奖金','浮动下限','浮动上限'][j]+'（'+unit+'）'+input(i+'_'+k,rule[k],months?'number':'annualMoney')+'</label>').join('')+
      '<p class="help" style="grid-column:1/-1" data-preview="'+i+'" aria-live="polite"></p>';
  }
  function readRule(i,mode){
    const rule={mode};
    if(mode==='months')rule.ids=checkedIds(i+'_baseId');
    for(const k of bonusKeys)rule[k]=read($('#editForm'),i+'_'+k,mode==='months'?'number':'annualMoney');
    return rule;
  }
  function formBase(ids){
    return monthlyBase(editable(),editRows.map((p,i)=>{
      const el=$('#editForm').elements.namedItem(i+'_amount');
      return el&&p.frequency==='monthly'?{...p,amount:read($('#editForm'),i+'_amount','money')}:p;
    }),ids);
  }
  function previewBonuses(){
    const linked=$('#editBody').querySelector('[data-linked-bonus]');
    if(linked)linked.textContent=editRows.filter(isBonus).map(p=>{
      const rule=bonusRule(editable(),p);
      if(rule.mode!=='months')return '';
      const base=formBase(rule.ids);
      const values=bonusKeys.map(k=>bonusYuan(rule,rule[k],base)?.toLocaleString('zh-CN'));
      return p.name+'（所选月薪 × '+rule.target+'）：'+(values[0]?values[0]+' 元'+(values[1]?'（'+values[1]+' – '+values[2]+' 元）':''):'待填写基本工资');
    }).filter(Boolean).join(' · ');
    for(const preview of $('#editBody').querySelectorAll('[data-preview]')){
      const i=preview.dataset.preview;
      const rule=readRule(i,$('#editForm').elements.namedItem(i+'_basis').value);
      const base=formBase(rule.ids);
      const [target,min,max]=bonusKeys.map(k=>bonusYuan(rule,rule[k],base));
      preview.textContent=(rule.mode==='months'?'计奖基数 '+yuan(base)+' · ':'')+'标准奖金 '+yuan(target)+(min!==null&&max!==null?' · 浮动 '+yuan(min)+' – '+yuan(max):'');
    }
  }
  function mountBonusInputs(){
    editRows.forEach((p,i)=>{
      if(!isBonus(p))return;
      const label=$('#editForm').elements.namedItem(i+'_amount')?.closest('label');
      if(!label)return;
      const box=document.createElement('fieldset');
      box.style.cssText='grid-column:1/-1;min-width:0;border:1px solid #cbd5e1;border-radius:10px;padding:12px';
      const rule=bonusRule(editable(),p);
      box.innerHTML='<legend>'+esc(p.name||'年终奖')+'</legend><div class="edit-grid" data-rule="'+i+'" data-mode="'+rule.mode+'">'+bonusInputs(i,rule)+'</div>';
      label.replaceWith(box);
    });
    previewBonuses();
  }
  $('#editBody').addEventListener('input',e=>{
    if(!planLabels[editAction]&&['number','checkbox'].includes(e.target.type))previewBonuses();
  });
  $('#editBody').addEventListener('change',e=>{
    if(!e.target.name?.endsWith('_basis'))return;
    const box=e.target.closest('[data-rule]'),i=box.dataset.rule;
    const rule=readRule(i,box.dataset.mode),base=formBase(rule.ids??(box.dataset.savedIds?JSON.parse(box.dataset.savedIds):undefined));
    if(rule.mode==='months')box.dataset.savedIds=JSON.stringify(rule.ids);
    rule.mode=e.target.value;
    if(rule.mode==='months'&&box.dataset.savedIds)rule.ids=JSON.parse(box.dataset.savedIds);
    for(const k of bonusKeys){
      if(rule[k]===null)continue;
      rule[k]=base>0?(rule.mode==='months'?Number((rule[k]/base).toFixed(10)):C.money(rule[k]*base)):null;
    }
    box.dataset.mode=rule.mode;
    box.innerHTML=bonusInputs(i,rule);
    previewBonuses();
    box.querySelector('select').focus();
  });
  function syncBonuses(items,strict){

    items.forEach((p,i)=>{
      if(!isBonus(p)){delete p.bonus;return;}
      const selector=$('#editForm').elements.namedItem(i+'_basis');
      p.bonus=selector?readRule(i,selector.value):bonusRule(editable(),p);
      const base=monthlyBase(editable(),items,p.bonus.ids);
      if(strict&&p.bonus.mode==='months'&&!C.known(base))throw Error('请勾选有金额的月薪收入项');
      p.amount=bonusYuan(p.bonus,p.bonus.target,base);
    });
    return items;
  }

  function openEdit(k){const r=editable();if(!r)return;editAction=k;$('#editError').textContent='';
    if(planLabels[k])openPlan(r,k);
    else if(k.startsWith('income')){
      editRows=C.clone(C.val(r,'components'));
      $('#editTitle').textContent=incomeRows.find(([key])=>key===k)[1];
      const fields=editRows.map((p,i)=>incomeGroup(p)===k?`<label>${esc(p.name||'收入项目')}（${{monthly:'每月',annual:'每年',once:'一次性'}[p.frequency]}）${input(i+'_amount',p.amount,rowType('incomeMoney',p))}</label>`:'').join('');
      $('#editBody').innerHTML='<div class="edit-grid">'+fields+'</div><button class="quiet small" type="button" id="allIncome">管理收入项目</button>';
    }else if(k==='calcSettings'){editRows=C.groups[5][2];$('#editTitle').textContent='测算条件';$('#editBody').innerHTML='<div class="edit-grid">'+editRows.map(([key,t,type])=>`<label>${key==='trialFactor'?'试用月薪系数（无试用期自动按 1）':t}${key==='trialFactor'&&C.val(r,'trialMonths')===0?input(key,1,type).replace('<input ','<input disabled '):input(key,C.val(r,key),fieldType(key,type))}</label>`).join('')+'</div>';}
    else if(schemas[k]){editRows=C.clone(C.val(r,k)||[]);$('#editBody').innerHTML='';renderRows();}
    else{const def=C.groups.flatMap(g=>g[2]).find(x=>x[0]===k),c=r.cells[k]||C.cell();$('#editTitle').textContent=C.comparisonGroups.flatMap(g=>g[1]).find(x=>x[0]===k)?.[1]||def?.[1]||k;$('#editBody').innerHTML=`<label>内容${input('value',C.bundles[k]?C.bundledValue(r,k):k==='start'&&/^\d{4}-\d{2}$/.test(c.value||'')?'':c.value,fieldType(k,def?.[2]))}</label>${k==='start'?'<p class="help">'+(/^\d{4}-\d{2}$/.test(c.value||'')?'原记录为 '+esc(c.value)+'，请选择具体日期。':'')+'首月工资按测算条件中的已确认系数计算。</p>':''}`;}
    if(k==='incomeSalary')$('#editBody').insertAdjacentHTML('beforeend','<p class="help" data-linked-bonus aria-live="polite"></p>');
    if(k.startsWith('income'))mountBonusInputs();
    $('#editor').showModal();}
  function renderRows(){const k=editAction,legacyTerms=$('#editForm').elements.namedItem?.('legacyTerms')?.value??C.bundledValue(editable(),'bonusTerms'),feeTerms=$('#editForm').elements.namedItem?.('feeTerms')?.value??C.val(editable(),'contributionTerms');$('#editTitle').textContent=({components:'收入项目',contributions:'缴费项目',taxYears:'年度税务背景',custom:'自定义比较项'})[k];$('#editBody').innerHTML=`<p class="help">每笔收入只添加一次，奖金与额外薪月请先核对是否为同一笔。周期收入的开始月留空沿用入职月份，结束月留空表示持续发放。缴费可直接填月额，或选择基数与比例自动计算。</p>${editRows.map((row,i)=>`<div class="item-editor"><div class="edit-grid">${schemas[k].filter(([name])=>{if(name==='bonusRange')return isBonus(row)&&!row.bonus;if(name==='source')return k==='components'&&row.tax==='exempt';if(k==='contributions'&&row.mode==='amount'&&['base','min','max','fixed','rounding'].includes(name))return false;if(k==='components'&&name==='payMonth'&&row.frequency!=='annual')return false;if(k==='components'&&name==='to'&&row.frequency==='once')return false;if(k==='components'&&name==='trial'&&(row.frequency!=='monthly'||C.val(editable(),'trialMonths')===0))return false;return true;}).map(([name,t,type])=>`<label>${t}${type==='fee'?(row.mode==='rate'?'比例（%）':'月缴额'):''}${input(i+'_'+name,row[name],rowType(type,row))}</label>`).join('')}</div><button type="button" class="quiet small" data-remove-row="${i}">移除此项</button></div>`).join('')}${k==='contributions'&&!editRows.length&&C.localFees(C.val(editable(),'city'),calcYear).length?'<button type="button" id="localFees" class="quiet">填入本地缴费标准</button>':''}<button type="button" id="addRow"  class="quiet">＋ 添加一项</button>${k==='components'&&C.bundledValue(editable(),'bonusTerms')?'<label>已有收入补充说明'+input('legacyTerms',legacyTerms)+'</label>':''}${k==='contributions'?'<label>参保地与特殊约定'+input('feeTerms',feeTerms)+'</label>':''}`;if(k==='components')mountBonusInputs();}
  function collectIncomeAmounts(){
    const form=$('#editForm');
    editRows.forEach((p,i)=>{const key=i+'_amount';if(form.elements.namedItem(key))p.amount=read(form,key,rowType('incomeMoney',p));});
  }
  function collectRows(){const rows=editRows.map((row,i)=>{const x={...row};for(const [name,,type]of schemas[editAction])if($('#editForm').elements.namedItem(i+'_'+name))x[name]=read($('#editForm'),i+'_'+name,rowType(type,row));return x;});return editAction==='components'?syncBonuses(rows,false):rows;}
  $('#editForm').onsubmit=e=>{e.preventDefault();try{const r=editable(),k=editAction,copy=C.clone(r);
    if(planLabels[k]){
      const plan=readPlan(),result=monthlyFees(r,k,plan);
      if(result.error)throw Error(result.error);
      update(k,plan);
    }else if(k.startsWith('income')){
      collectIncomeAmounts();
      syncBonuses(editRows,true);validateSelections(r,editRows);
      copy.cells.components.value=editRows;
      C.validate({schema:1,boardId:seed.boardId,records:[copy]});
      update('components',editRows);
    }else if(schemas[k]){const value=collectRows();if(k==='components')validateSelections(r,value);copy.cells[k]=C.cell(value);C.validate({schema:1,boardId:seed.boardId,records:[copy]});if(e.target.elements.namedItem('legacyTerms')){for(const old of C.bundles.bonusTerms)r.cells[old]={...(r.cells[old]||C.cell()),value:old==='bonusTerms'?read(e.target,'legacyTerms'):null};}if(e.target.elements.namedItem('feeTerms'))r.cells.contributionTerms={...(r.cells.contributionTerms||C.cell()),value:read(e.target,'feeTerms')};update(k,value);}
    else if(k==='calcSettings'){for(const [key,,type] of editRows)copy.cells[key]={...(copy.cells[key]||C.cell()),value:read(e.target,key,fieldType(key,type))};C.validate({schema:1,boardId:seed.boardId,records:[copy]});r.cells=copy.cells;if(draft)render();else persist();}
    else{const type=C.groups.flatMap(g=>g[2]).find(x=>x[0]===k)?.[2];copy.cells[k]={...(copy.cells[k]||C.cell()),value:read(e.target,'value',fieldType(k,type))};C.validate({schema:1,boardId:seed.boardId,records:[copy]});if(C.bundles[k]){for(const old of C.bundles[k])r.cells[old]={...(r.cells[old]||C.cell()),value:old===k?copy.cells[k].value:null};if(draft)render();else persist();}else update(k,copy.cells[k].value);}
    $('#editError').textContent='';$('#editor').close();}catch(err){$('#editError').textContent=err.message;}};
  $('#editor').addEventListener('close',()=>{if(!$('#editor').open){$('#editBody').replaceChildren();editRows=[];}});
  function snapshot(label){const r=current();r.versions.push({id:'v-'+Date.now(),label,date:new Date().toISOString(),cells:C.clone(r.cells)});}
  function download(data,name){const url=URL.createObjectURL(new Blob([JSON.stringify(data,null,2)],{type:'application/json'})),a=document.createElement('a');a.href=url;a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);}
  document.addEventListener('click',e=>{
    const b=e.target.closest('button');if(!b)return;
    if(b.id==='chartMode'||b.dataset.mode==='private'){
      privateChart=!privateChart;
      try { localStorage.setItem(key+':private-chart',String(privateChart)); } catch {}
      render();
      $('#chartMode').focus();
      return;
    }
    if(b.dataset.open||b.dataset.calc){activeId=b.dataset.open||b.dataset.calc;draft=null;render();}
    if(b.dataset.inline){if(draft&&!confirm('退出当前假设试算并编辑原始报价？'))return;draft=null;activeId=b.dataset.inline;openEdit(b.dataset.key);}
    if(b.dataset.edit)openEdit(b.dataset.edit);
    if(b.id==='add'){const r=C.newRecord('manual-'+Date.now());state.records.push(r);activeId=r.id;draft=null;persist();openEdit('company');}
    if(b.id==='export')download({schema:1,boardId:seed.boardId,exportedAt:new Date().toISOString(),records:state.records,conflicts,base},'offer-comparison-state.json');
    if(b.id==='print')window.print();if(b.id==='cancelEdit')$('#editor').close();
    if(b.id==='localFees'&&editAction==='contributions'&&!editRows.length){editRows=C.localFees(C.val(editable(),'city'),calcYear);renderRows();return;}
    if(b.id==='legacyFees'){editAction='contributions';editRows=C.clone(C.val(editable(),'contributions'));renderRows();}
    if(b.id==='allIncome'){collectIncomeAmounts();syncBonuses(editRows,false);editAction='components';renderRows();}
    if(b.id==='addRow'){editRows=collectRows();editRows.push(editAction==='components'?C.component():editAction==='contributions'?C.contribution():editAction==='taxYears'?{year:calcYear,income:null,deduction:null,withheld:null,annualSpecial:null,bonusUsed:false,source:''}:{name:'',value:'',source:''});renderRows();}
    if(b.dataset.removeRow!==undefined){editRows=collectRows();editRows.splice(Number(b.dataset.removeRow),1);renderRows();}
    if(b.dataset.resolve!==undefined){const c=conflicts[Number(b.dataset.resolve)];state.records.find(r=>r.id===c.id).cells[c.key]=C.clone(c[b.dataset.side]);conflicts.splice(Number(b.dataset.resolve),1);persist();}
    if(b.id==='startDraft'){draft=C.clone(current());render();}if(b.id==='discardDraft'){draft=null;render();}
    if(b.id==='commitDraft'&&draft&&confirm('确认对方已提供这一调整方案？将保留旧版，并把试算更新为当前报价。')){snapshot('调整前报价');current().cells=C.clone(draft.cells);current().updatedAt=new Date().toISOString();draft=null;persist();}

  });
  document.addEventListener('change',e=>{
    const t=e.target;
    if(t.id==='archived'){render();return;}
    if(t.id==='recordSelect'){activeId=t.value;draft=null;}
    if(t.id==='calcYear')calcYear=Math.min(2100,Math.max(2023,Number(t.value)||new Date().getFullYear()+1));
    if(t.id==='scenario')scenario=t.value;
    if(t.id==='bonusMode')bonusMode=t.value;
    if(['recordSelect','calcYear','scenario','bonusMode'].includes(t.id)){render();return;}
    if(t.form?.id!=='editForm')return;
    if(planLabels[editAction]){previewPlan();return;}
    if(editAction==='calcSettings'&&t.name==='trialMonths'){
      $('#editForm').elements.namedItem('trialFactor').disabled=t.value==='0';
    }
    if((editAction==='components'&&/_(tax|frequency|kind)$/.test(t.name))||(editAction==='contributions'&&t.name.endsWith('_mode'))){
      editRows=collectRows();
      renderRows();
    }
  });
  $('#import').onchange=async e=>{try{const data=C.validate(JSON.parse(await e.target.files[0].text()));if(data.boardId!==seed.boardId)throw Error('这份导出属于另一张看板；请由 AI 核实合并');const result=C.merge(data.base?C.validate(data.base):base,state,data);state=result.data;conflicts.push(...result.conflicts,...(data.conflicts||[]));persist();}catch(err){alert('导入失败：'+err.message);}e.target.value='';};
  window.addEventListener('storage',e=>{if(e.key===key)$('#saveState').textContent='另一个标签页修改了资料。先导出当前记录，再刷新核对，避免覆盖。';});
  render();
})();
