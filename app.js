(() => {
  'use strict';
  const KEY = 'circuit-study-calendar-v1';
  const DEFAULT_START = '2026-12-13';
  const $ = (id) => document.getElementById(id);
  const allTaskIds = new Set(Array.from({length:84},(_,i)=>tasksForDay(i)).flat().map(t=>t.id));
  const dayKey = (index) => 'd'+index;
  const isoDate = (date) => date.toISOString().slice(0,10);
  const dateNumber = (value) => Date.parse(value+'T00:00:00Z');
  const addDays = (value,days) => isoDate(new Date(dateNumber(value)+days*86400000));
  const validDate = (value) => typeof value==='string' && /^20\d\d-\d\d-\d\d$|^2100-\d\d-\d\d$/.test(value) && Number.isFinite(dateNumber(value)) && isoDate(new Date(dateNumber(value)))===value && value>='2020-01-01' && value<='2100-12-31';
  function today() {
    const parts = new Intl.DateTimeFormat('en-US',{timeZone:'Asia/Shanghai',year:'numeric',month:'2-digit',day:'2-digit'}).formatToParts(new Date());
    const part = (type) => parts.find(p=>p.type===type).value;
    return `${part('year')}-${part('month')}-${part('day')}`;
  }
  function emptyState() { return {version:1,startDate:DEFAULT_START,done:{},checked:{},notes:{}}; }
  function validateState(input) {
    if (!input || input.version!==1 || !validDate(input.startDate)) throw new Error('备份格式或开始日期无效。');
    const output = emptyState();
    output.startDate = input.startDate;
    for (const field of ['done','checked','notes']) {
      if (!input[field] || typeof input[field]!=='object' || Array.isArray(input[field])) throw new Error('备份缺少学习记录。');
    }
    for (const [id,value] of Object.entries(input.done)) {
      if (!allTaskIds.has(id) || typeof value!=='boolean') throw new Error('备份包含未知任务。');
      output.done[id] = value;
    }
    for (const [id,value] of Object.entries(input.notes)) {
      if (!/^d\d+$/.test(id) || Number(id.slice(1))>83 || typeof value!=='string' || value.length>3000) throw new Error('备份笔记格式无效。');
      output.notes[id] = value;
    }
    for (const [id,value] of Object.entries(input.checked)) {
      const index = Number(id.slice(1));
      if (!/^d\d+$/.test(id) || index>83 || typeof value!=='string' || !Number.isFinite(Date.parse(value))) throw new Error('备份打卡格式无效。');
      if (tasksForDay(index).every(t=>output.done[t.id])) output.checked[id]=value;
    }
    return output;
  }
  let state = emptyState();
  try { const raw=localStorage.getItem(KEY); if(raw) state=validateState(JSON.parse(raw)); }
  catch { $('storage-warning').hidden=false; $('storage-warning').textContent='原有记录读取失败或浏览器限制存储。请通过设置导入备份；继续操作前可保留浏览器中的原记录。'; }
  if (state.startDate === '2026-11-16' && Object.keys(state.done).length === 0 && Object.keys(state.checked).length === 0 && Object.keys(state.notes).length === 0) {
    state.startDate = DEFAULT_START;
  }
  let selected = today();
  let visibleMonth = selected.slice(0,7)+'-01';
  let knownToday = today();
  let toastTimeout;
  function save() {
    try { localStorage.setItem(KEY,JSON.stringify(state)); }
    catch { $('storage-warning').hidden=false; }
  }
  function notify(message) {
    $('toast').textContent=message; $('toast').classList.add('visible');
    clearTimeout(toastTimeout); toastTimeout=setTimeout(()=>$('toast').classList.remove('visible'),3200);
  }
  function indexFor(date) { return Math.round((dateNumber(date)-dateNumber(state.startDate))/86400000); }
  function dateFor(index) { return addDays(state.startDate,index); }
  function isChecked(index) { return Boolean(state.checked[dayKey(index)]) && tasksForDay(index).length>0 && tasksForDay(index).every(t=>state.done[t.id]); }
  function currentWeek() { return Math.min(11,Math.max(0,Math.floor(indexFor(today())/7))); }
  function celebrate() {
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    for(let i=0;i<26;i++) {
      const piece=document.createElement('span');piece.className='confetti';
      piece.style.setProperty('--dx',`${(Math.random()-.5)*700}px`);
      piece.style.setProperty('--dy',`${(Math.random()-.7)*500}px`);
      piece.style.background=['#235c49','#d2e89b','#d3a346','#9fc9b4'][i%4];
      $('celebration').append(piece);setTimeout(()=>piece.remove(),1200);
    }
  }
  function renderStats() {
    let days=0,completed=0,weekDone=0;
    const now=today(), week=currentWeek();
    for(let i=0;i<84;i++) {
      if(dateFor(i)>now) continue;
      if(isChecked(i)) days++;
      const n=tasksForDay(i).filter(t=>state.done[t.id]).length;
      completed+=n;if(Math.floor(i/7)===week)weekDone+=n;
    }
    let streak=0,cursor=Math.min(indexFor(now),83);
    if(cursor>=0 && !isChecked(cursor)) cursor--;
    if(indexFor(now)>84) cursor=-1;
    while(cursor>=0 && isChecked(cursor)) { streak++;cursor--; }
    const xp=completed*10+days*20;
    $('day-count').innerHTML=`${days}<small>天</small>`;
    $('streak').innerHTML=`${streak}<small>天</small>`;
    $('xp').innerHTML=`${xp}<small>XP</small>`;
    $('week-progress').innerHTML=`${weekDone}<small>/ 14</small>`;
    $('stage-tag').textContent=indexFor(now)<0?'准备开始 · 12 周计划':indexFor(now)>83?'十二周已走过 · 回看成长':`第 ${week+1} 周 · ${STUDY_WEEKS[week].name}`;
    $('energy-label').textContent=`${Math.round(weekDone/14*100)}%`;
    $('energy-fill').style.width=`${weekDone/14*100}%`;
    $('energy-caption').textContent=weekDone===14?'本周电量已满，给自己一个肯定。':'每完成一个小任务，就积攒一点能量。';
    const badges=[['⚡','第一次通电','完成首次打卡',days>=1],['🌱','稳步生长','累计打卡 7 天',days>=7],['🔬','实验室常客','完成 3 次每周实验',Array.from({length:12},(_,w)=>w*7+5).filter(i=>dateFor(i)<=now && state.done[`d${i}t0`]).length>=3],['🏅','持续探索者','累计打卡 28 天',days>=28]];
    $('badges').replaceChildren(...badges.map(([icon,title,description,earned])=>{
      const element=document.createElement('div');element.className='badge'+(earned?' earned':'');
      element.innerHTML=`<div class="badge-icon">${icon}</div><div><strong>${title}</strong><span class="small">${earned?'已解锁 · ':''}${description}</span></div>`;return element;
    }));
  }
  function renderCalendar() {
    const monthDate=new Date(dateNumber(visibleMonth));
    $('month-title').textContent=`${monthDate.getUTCFullYear()} 年 ${monthDate.getUTCMonth()+1} 月`;
    const offset=(monthDate.getUTCDay()+6)%7, first=addDays(visibleMonth,-offset);
    const buttons=[];
    for(let i=0;i<42;i++) {
      const date=addDays(first,i), index=indexFor(date), planned=index>=0&&index<84;
      const button=document.createElement('button');
      button.className='day';
      if(date.slice(0,7)!==visibleMonth.slice(0,7))button.classList.add('outside-month');
      if(planned)button.classList.add('has-work');
      if(isChecked(index))button.classList.add('checked');
      else if(planned&&tasksForDay(index).some(t=>state.done[t.id]))button.classList.add('partial');
      if(date===today()) {button.classList.add('today');button.setAttribute('aria-current','date');}
      if(date===selected)button.classList.add('selected');
      button.setAttribute('aria-pressed',String(date===selected));
      button.setAttribute('aria-label',`${date}${isChecked(index)?'，已打卡':planned?'，有学习任务':'，计划外'}`);
      button.innerHTML=`<span class="day-number">${Number(date.slice(8))}</span><span class="day-mark"></span>`;
      button.addEventListener('click',()=>{selected=date;render();});buttons.push(button);
    }
    $('calendar').replaceChildren(...buttons);
  }
  function renderTasks() {
    const index=indexFor(selected),tasks=tasksForDay(index),planned=tasks.length>0,future=selected>today();
    const week=planned?Math.floor(index/7):currentWeek(),info=STUDY_WEEKS[week];
    const weekday=new Intl.DateTimeFormat('zh-CN',{weekday:'long',timeZone:'UTC'}).format(new Date(dateNumber(selected)));
    $('selected-day-label').textContent=`${selected.replaceAll('-',' / ')} · ${weekday}`;
    $('task-heading').textContent=selected===today()?'今天的小目标':future?'提前看看这一天':'回看这一天';
    $('daily-duration').textContent=planned?`约 ${tasks.reduce((sum,t)=>sum+t.minutes,0)} 分钟`:'自由安排';
    $('daily-intro').textContent=planned?`第 ${week+1} 周 · ${info.name}${index%7===6?' · 轻量复盘日':''}`:selected<state.startDate?'计划还未开始，可以在设置中调整开始日期。':'这一天在十二周计划之外，可以回看任意一周。';
    $('week-title').textContent=`W${String(week+1).padStart(2,'0')} · ${info.name}`;
    $('week-goal').textContent=info.goal;
    $('week-resources').replaceChildren();
    const links = [['本周课程 ↗', info.source], ['茶瘾Q · G474 ↗', COURSE_STM]];
    if (info.source !== COURSE_POWER) links.push(['茶瘾Q · 电源拓扑 ↗', COURSE_POWER]);
    for (const [label, url] of links) {
      const link=document.createElement('a');link.textContent=label;link.href=url;link.target='_blank';link.rel='noopener noreferrer';$('week-resources').append(link);
    }
    $('task-list').replaceChildren(...tasks.map(task=>{
      const label=document.createElement('label');label.className='task'+(state.done[task.id]?' done':'');
      const checkbox=document.createElement('input');checkbox.type='checkbox';checkbox.checked=Boolean(state.done[task.id]);checkbox.disabled=future;checkbox.setAttribute('aria-label',task.title);
      const body=document.createElement('div');
      const title=document.createElement('div');title.className='task-title';title.textContent=task.title;
      const detail=document.createElement('p');detail.textContent=task.detail;
      const meta=document.createElement('div');meta.className='task-meta';meta.innerHTML=`<span>${task.type}</span><span>${task.minutes} 分钟 · +10 XP</span>`;
      body.append(title,detail,meta);label.append(checkbox,body);
      checkbox.addEventListener('change',()=>{state.done[task.id]=checkbox.checked;delete state.checked[dayKey(index)];save();render();});
      return label;
    }));
    const checked=isChecked(index),allDone=planned&&tasks.every(t=>state.done[t.id]);
    $('checkin').disabled=!planned||future||!allDone||checked;
    $('checkin').textContent=checked?'✓ 已打卡，今天的进步已点亮':future?'这一天还没到':allDone?(selected===today()?'完成今日打卡 · +20 XP':'补记这一天 · +20 XP'):'完成任务后，点亮这一天';
    $('checkin-hint').textContent=checked?'想修改记录？取消任务勾选后可重新打卡。':future?'可以预览任务，到当天再记录真实进度。':planned?'按实际完成情况勾选。慢一点，也是在向前。':'开始日期可以在「学习设置」中修改。';
    $('notes-area').hidden=!planned;$('daily-note').value=state.notes[dayKey(index)]||'';$('daily-note').disabled=future;
  }
  function renderRoadmap() {
    $('roadmap').replaceChildren(...STUDY_WEEKS.map((week,w)=>{
      const button=document.createElement('button');button.className='week-card'+(Math.floor(indexFor(selected)/7)===w?' active':'');
      const done=Array.from({length:7},(_,d)=>w*7+d).filter(i=>dateFor(i)<=today()&&isChecked(i)).length;
      button.innerHTML=`<span>WEEK ${String(w+1).padStart(2,'0')}</span><strong>${week.name}</strong><small>${dateFor(w*7).slice(5)} 起 · ${done}/7 天已打卡</small>`;
      button.addEventListener('click',()=>{selected=dateFor(w*7);visibleMonth=selected.slice(0,7)+'-01';render();document.querySelector('.task-panel').scrollIntoView({block:'start'});});
      return button;
    }));
  }
  function render() {renderStats();renderCalendar();renderTasks();renderRoadmap();}
  $('daily-note').addEventListener('input',()=>{const index=indexFor(selected);if(index<0||index>83||selected>today())return;state.notes[dayKey(index)]=$('daily-note').value;save();});
  $('checkin').addEventListener('click',()=>{
    const index=indexFor(selected);if(index<0||index>83||selected>today()||isChecked(index)||!tasksForDay(index).every(t=>state.done[t.id]))return;
    state.checked[dayKey(index)]=new Date().toISOString();save();render();celebrate();notify('打卡成功！学习电容又充满了一点。+20 XP');
  });
  for(const [id,delta] of [['previous-month',-1],['next-month',1]])$(id).addEventListener('click',()=>{
    const d=new Date(dateNumber(visibleMonth));d.setUTCMonth(d.getUTCMonth()+delta);visibleMonth=isoDate(d);renderCalendar();
  });
  $('today-button').addEventListener('click',()=>{selected=today();visibleMonth=selected.slice(0,7)+'-01';render();});
  $('settings-button').addEventListener('click',()=>{$('start-date').value=state.startDate;$('settings').showModal();});
  $('save-start').addEventListener('click',()=>{
    const value=$('start-date').value;if(!validDate(value)){notify('请选择有效的开始日期。');return;}
    if(value!==state.startDate&&Object.keys(state.done).length&&!confirm('更改开始日期会平移所有任务。已完成状态会保留在对应任务上，打卡日期和连续天数将重新计算。继续吗？'))return;
    state.startDate=value;save();selected=today();visibleMonth=selected.slice(0,7)+'-01';$('settings').close();render();notify('开始日期已更新。');
  });
  $('export').addEventListener('click',()=>{
    const url=URL.createObjectURL(new Blob([JSON.stringify(state,null,2)],{type:'application/json'}));
    const link=document.createElement('a');link.href=url;link.download=`电路学习记录-${today()}.json`;link.click();setTimeout(()=>URL.revokeObjectURL(url),1000);notify('已导出学习记录。');
  });
  $('import-button').addEventListener('click',()=>$('import-file').click());
  $('import-file').addEventListener('change',async()=>{
    const file=$('import-file').files[0];if(!file)return;
    try {
      if(file.size>1_000_000)throw new Error('文件过大，请选择本日历导出的备份。');
      const incoming=validateState(JSON.parse(await file.text()));
      if(!confirm('导入将替换当前浏览器中的学习记录，是否继续？'))return;
      state=incoming;save();$('settings').close();render();notify('记录已恢复。');
    }catch(error){notify(error instanceof SyntaxError?'文件不是有效的学习记录备份。':error.message);}
    finally{$('import-file').value='';}
  });
  window.addEventListener('storage',event=>{
    if(event.key!==KEY||!event.newValue)return;
    try{state=validateState(JSON.parse(event.newValue));render();}catch{notify('另一窗口的记录格式异常，请检查备份。');}
  });
  function checkDateChange(){if(today()!==knownToday){const wasToday=selected===knownToday;knownToday=today();if(wasToday){selected=knownToday;visibleMonth=selected.slice(0,7)+'-01';}render();}}
  window.addEventListener('focus',checkDateChange);setInterval(checkDateChange,30_000);
  render();
})();
