const fmt=n=>Number(n).toFixed(3);
const translations={easy:'Dễ',medium:'Trung bình',hard:'Khó',adversarial:'Đối kháng',hallucination:'Ảo giác',irrelevant:'Không liên quan',incomplete:'Thiếu thông tin',off_topic:'Lệch chủ đề',refusal:'Từ chối'};
const label=s=>translations[s]||s.replaceAll('_',' ');
let benchmark,actual,golden,filter='all';

async function load(){
  [benchmark,actual,golden]=await Promise.all([
    fetch('../artifacts/benchmark_results.json').then(r=>r.json()),
    fetch('../artifacts/actual_answers.json').then(r=>r.json()),
    fetch('../golden_dataset.json').then(r=>r.json())]);
  render();
}
function render(){
  const s=benchmark.summary,pct=Math.round(s.pass_rate*100);
  document.querySelector('#pass-rate').textContent=pct+'%';
  document.querySelector('#score-ring').style.background=`conic-gradient(var(--lime) ${pct*3.6}deg,#20262c 0)`;
  document.querySelector('#gate').innerHTML=`<span></span>${pct>=80?'SẴN SÀNG TRIỂN KHAI':'CẦN CẢI THIỆN'}`;
  document.querySelector('#pass-copy').textContent=`${s.passed}/${s.total} câu trả lời vượt qua cả ba ngưỡng chất lượng.`;
  document.querySelector('#model').textContent=actual.agent.model+' / top-k '+actual.agent.top_k;
  document.querySelector('#run-date').textContent=new Date(actual.generated_at).toLocaleDateString('vi-VN');
  const metrics=[['Context Recall',s.avg_context_recall,'Độ phủ bằng chứng'],['Context Precision',s.avg_context_precision,'Chất lượng xếp hạng'],['Faithfulness',s.avg_faithfulness,'Claim có căn cứ'],['Relevance',s.avg_relevance,'Bám sát câu hỏi'],['Completeness',s.avg_completeness,'Đủ ý bắt buộc']];
  const sorted=[...metrics].sort((a,b)=>b[1]-a[1]);
  document.querySelector('#strongest').textContent=`${sorted[0][0]} · ${fmt(sorted[0][1])}`;
  document.querySelector('#weakest').textContent=`${sorted.at(-1)[0]} · ${fmt(sorted.at(-1)[1])}`;
  document.querySelector('#metric-grid').innerHTML=metrics.map(([name,v,desc],i)=>`<article class="metric panel"><div class="panel-label">0${i+1}</div><div class="value">${fmt(v)}</div><h3>${name}</h3><p>${desc}<br>${v>=.8?'Tốt — tiếp tục theo dõi':v>=.6?'Cần cải thiện — lặp lại':'Vấn đề lớn — điều tra'}</p><div class="meter"><i style="width:${v*100}%"></i></div></article>`).join('');
  const counts=golden.qa_pairs.reduce((a,q)=>(a[q.difficulty]=(a[q.difficulty]||0)+1,a),{});
  document.querySelector('#difficulty-bars').innerHTML=Object.entries(counts).map(([k,v])=>`<div class="bar-row"><span>${label(k)}</span><div class="bar-track"><div class="bar-fill" style="width:${v/7*100}%"></div></div><b>${v}</b></div>`).join('');
  renderCases();
  const failures=s.failure_types||{},max=Math.max(...Object.values(failures),1);
  document.querySelector('#failure-bars').innerHTML=Object.entries(failures).map(([k,v])=>`<div class="failure-bar"><header><span>${label(k)}</span><b>${v}</b></header><div class="bar-track"><div class="bar-fill" style="width:${v/max*100}%"></div></div></div>`).join('');
}
function renderCases(){
  const rows=benchmark.results.filter(r=>filter==='all'||(filter==='passed'?r.passed:!r.passed));
  document.querySelector('#case-body').innerHTML=rows.map(r=>`<tr data-id="${r.id}"><td class="id">${r.id}</td><td class="difficulty">${label(r.difficulty)}</td><td>${r.question}</td><td>${fmt(r.context_recall)}</td><td>${fmt(r.faithfulness)}</td><td><b>${fmt(r.overall)}</b></td><td><span class="status ${r.passed?'pass':'fail'}">${r.passed?'ĐẠT':'CHƯA ĐẠT'}</span></td></tr>`).join('');
  document.querySelectorAll('tbody tr').forEach(tr=>tr.onclick=()=>openCase(tr.dataset.id));
}
function openCase(id){
  const r=benchmark.results.find(x=>x.id===id),a=actual.answers.find(x=>x.id===id),g=golden.qa_pairs.find(x=>x.id===id);
  const scores=[['Recall',r.context_recall],['Precision',r.context_precision],['Faithful',r.faithfulness],['Relevant',r.relevance],['Complete',r.completeness],['Tổng',r.overall]];
  document.querySelector('#dialog-content').innerHTML=`<div class="panel-label">${r.id} / ${label(r.difficulty).toUpperCase()} / ${r.passed?'ĐẠT':'CHƯA ĐẠT · '+label(r.failure_type)}</div><h2 class="dialog-title">${r.question}</h2><div class="score-strip">${scores.map(([k,v])=>`<div><small>${k}</small><b>${fmt(v)}</b></div>`).join('')}</div><h3>Câu trả lời thực tế</h3><div class="answer">${r.actual_answer}</div><h3>Câu trả lời kỳ vọng</h3><div class="answer">${g.expected_answer}</div><h3>Bằng chứng truy xuất</h3>${a.retrieved_contexts.map((c,i)=>`<div class="chunk"><b>0${i+1} · ${c.source_doc} · ${c.chunk_id} · ${c.score.toFixed(2)}</b><p>${c.text}</p></div>`).join('')}`;
  document.querySelector('#case-dialog').showModal();
}
document.querySelectorAll('.nav').forEach(b=>b.onclick=()=>document.querySelector('#'+b.dataset.target).scrollIntoView());
document.querySelectorAll('.chip').forEach(b=>b.onclick=()=>{document.querySelectorAll('.chip').forEach(x=>x.classList.remove('active'));b.classList.add('active');filter=b.dataset.filter;renderCases()});
document.querySelector('.close').onclick=()=>document.querySelector('#case-dialog').close();
document.querySelector('#case-dialog').onclick=e=>{if(e.target.id==='case-dialog')e.target.close()};
window.addEventListener('scroll',()=>{let current='overview';document.querySelectorAll('.section').forEach(s=>{if(scrollY>=s.offsetTop-200)current=s.id});document.querySelectorAll('.nav').forEach(n=>n.classList.toggle('active',n.dataset.target===current))});

const chatForm=document.querySelector('#chat-form'),chatInput=document.querySelector('#chat-input'),messages=document.querySelector('#messages'),sendButton=document.querySelector('#send-button');
function addMessage(type,text,sources=[]){
  const el=document.createElement('div');el.className=`message ${type}`;el.innerHTML=`<span>${type==='user'?'BẠN':'NORTHSTAR AI'}</span><p></p>`;el.querySelector('p').textContent=text;
  if(sources.length){const list=document.createElement('div');list.className='source-list';sources.forEach((s,i)=>{const item=document.createElement('div');item.className='source-item';item.innerHTML=`<b>Nguồn ${i+1}</b>${s.source_doc} · ${s.chunk_id} · ${s.score}<p></p>`;item.querySelector('p').textContent=s.text;item.onclick=()=>item.classList.toggle('open');list.append(item)});el.append(list)}
  messages.append(el);messages.scrollTop=messages.scrollHeight;return el;
}
async function ask(message){
  addMessage('user',message);sendButton.disabled=true;chatInput.disabled=true;
  const typing=document.createElement('div');typing.className='message bot';typing.innerHTML='<span>NORTHSTAR AI</span><div class="typing"><i></i><i></i><i></i></div>';messages.append(typing);messages.scrollTop=messages.scrollHeight;
  try{
    const res=await fetch('/api/chat',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({message})});
    const contentType=res.headers.get('content-type')||'';
    if(!contentType.includes('application/json'))throw new Error('Server hiện tại không hỗ trợ chat. Hãy dừng server cũ và chạy lại: .\\.venv\\Scripts\\python.exe demo_server.py');
    const data=await res.json();typing.remove();
    if(!res.ok)throw new Error(data.error||'Không thể xử lý yêu cầu.');
    addMessage('bot',data.answer,data.sources);
  }catch(err){typing.remove();addMessage('error',err.message)}finally{sendButton.disabled=false;chatInput.disabled=false;chatInput.focus()}
}
chatForm.onsubmit=e=>{e.preventDefault();const message=chatInput.value.trim();if(message){chatInput.value='';ask(message)}};
document.querySelectorAll('.suggestions button').forEach(b=>b.onclick=()=>ask(b.textContent));
chatInput.onkeydown=e=>{if(e.key==='Enter'&&!e.shiftKey){e.preventDefault();chatForm.requestSubmit()}};
load().catch(err=>{document.body.innerHTML=`<pre style="padding:40px;color:#ff5f64">Không thể tải artifacts. Hãy chạy demo_server.py từ thư mục project.\n${err}</pre>`});
