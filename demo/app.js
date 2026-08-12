const fmt = n => Number(n).toFixed(3);
const label = s => s.replaceAll('_',' ').replace(/\b\w/g,c=>c.toUpperCase());
let benchmark, actual, golden, filter='all';

async function load(){
  [benchmark,actual,golden]=await Promise.all([
    fetch('../artifacts/benchmark_results.json').then(r=>r.json()),
    fetch('../artifacts/actual_answers.json').then(r=>r.json()),
    fetch('../golden_dataset.json').then(r=>r.json())
  ]);
  render();
}

function render(){
  const s=benchmark.summary, pct=Math.round(s.pass_rate*100);
  document.querySelector('#pass-rate').textContent=pct+'%';
  document.querySelector('#score-ring').style.background=`conic-gradient(var(--lime) ${pct*3.6}deg,#20262c 0)`;
  document.querySelector('#gate').innerHTML=`<span></span>${pct>=80?'READY TO DEPLOY':'HOLD FOR IMPROVEMENT'}`;
  document.querySelector('#pass-copy').textContent=`${s.passed} of ${s.total} answers cleared all three answer-quality thresholds.`;
  document.querySelector('#model').textContent=actual.agent.model+' / top-k '+actual.agent.top_k;
  document.querySelector('#run-date').textContent=new Date(actual.generated_at).toLocaleDateString('en-GB',{day:'2-digit',month:'short',year:'numeric'}).toUpperCase();
  const metrics=[['Context Recall',s.avg_context_recall,'Evidence coverage'],['Context Precision',s.avg_context_precision,'Ranking quality'],['Faithfulness',s.avg_faithfulness,'Grounded claims'],['Relevance',s.avg_relevance,'Question alignment'],['Completeness',s.avg_completeness,'Required claims']];
  const sorted=[...metrics].sort((a,b)=>b[1]-a[1]);
  document.querySelector('#strongest').textContent=`${sorted[0][0]} · ${fmt(sorted[0][1])}`;
  document.querySelector('#weakest').textContent=`${sorted.at(-1)[0]} · ${fmt(sorted.at(-1)[1])}`;
  document.querySelector('#metric-grid').innerHTML=metrics.map(([name,v,desc],i)=>`<article class="metric panel"><div class="panel-label">0${i+1}</div><div class="value">${fmt(v)}</div><h3>${name}</h3><p>${desc}<br>${v>=.8?'Good — monitor':v>=.6?'Needs work — iterate':'Significant issue — investigate'}</p><div class="meter"><i style="width:${v*100}%"></i></div></article>`).join('');
  const counts=golden.qa_pairs.reduce((a,q)=>(a[q.difficulty]=(a[q.difficulty]||0)+1,a),{});
  document.querySelector('#difficulty-bars').innerHTML=Object.entries(counts).map(([k,v])=>`<div class="bar-row"><span>${label(k)}</span><div class="bar-track"><div class="bar-fill" style="width:${v/7*100}%"></div></div><b>${v}</b></div>`).join('');
  renderCases();
  const failures=s.failure_types||{}; const max=Math.max(...Object.values(failures),1);
  document.querySelector('#failure-bars').innerHTML=Object.entries(failures).map(([k,v])=>`<div class="failure-bar"><header><span>${label(k)}</span><b>${v}</b></header><div class="bar-track"><div class="bar-fill" style="width:${v/max*100}%"></div></div></div>`).join('');
}

function renderCases(){
  const rows=benchmark.results.filter(r=>filter==='all'||(filter==='passed'?r.passed:!r.passed));
  document.querySelector('#case-body').innerHTML=rows.map(r=>`<tr data-id="${r.id}"><td class="id">${r.id}</td><td class="difficulty">${r.difficulty}</td><td>${r.question}</td><td>${fmt(r.context_recall)}</td><td>${fmt(r.faithfulness)}</td><td><b>${fmt(r.overall)}</b></td><td><span class="status ${r.passed?'pass':'fail'}">${r.passed?'PASS':'FAIL'}</span></td></tr>`).join('');
  document.querySelectorAll('tbody tr').forEach(tr=>tr.onclick=()=>openCase(tr.dataset.id));
}

function openCase(id){
  const r=benchmark.results.find(x=>x.id===id), a=actual.answers.find(x=>x.id===id), g=golden.qa_pairs.find(x=>x.id===id);
  const scores=[['Recall',r.context_recall],['Precision',r.context_precision],['Faithful',r.faithfulness],['Relevant',r.relevance],['Complete',r.completeness],['Overall',r.overall]];
  document.querySelector('#dialog-content').innerHTML=`<div class="panel-label">${r.id} / ${r.difficulty.toUpperCase()} / ${r.passed?'PASS':'FAIL · '+label(r.failure_type)}</div><h2 class="dialog-title">${r.question}</h2><div class="score-strip">${scores.map(([k,v])=>`<div><small>${k}</small><b>${fmt(v)}</b></div>`).join('')}</div><h3>Actual answer</h3><div class="answer">${r.actual_answer}</div><h3>Expected answer</h3><div class="answer">${g.expected_answer}</div><h3>Retrieved evidence</h3>${a.retrieved_contexts.map((c,i)=>`<div class="chunk"><b>0${i+1} · ${c.source_doc} · ${c.chunk_id} · ${c.score.toFixed(2)}</b><p>${c.text}</p></div>`).join('')}`;
  document.querySelector('#case-dialog').showModal();
}

document.querySelectorAll('.nav').forEach(b=>b.onclick=()=>{document.querySelector('#'+b.dataset.target).scrollIntoView();});
document.querySelectorAll('.chip').forEach(b=>b.onclick=()=>{document.querySelectorAll('.chip').forEach(x=>x.classList.remove('active'));b.classList.add('active');filter=b.dataset.filter;renderCases();});
document.querySelector('.close').onclick=()=>document.querySelector('#case-dialog').close();
document.querySelector('#case-dialog').onclick=e=>{if(e.target.id==='case-dialog')e.target.close()};
window.addEventListener('scroll',()=>{let current='overview';document.querySelectorAll('.section').forEach(s=>{if(scrollY>=s.offsetTop-200)current=s.id});document.querySelectorAll('.nav').forEach(n=>n.classList.toggle('active',n.dataset.target===current));});
load().catch(err=>{document.body.innerHTML=`<pre style="padding:40px;color:#ff5f64">Could not load artifacts. Run demo_server.py from the project root.\n${err}</pre>`});
