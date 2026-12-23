document.addEventListener('DOMContentLoaded',()=>{
const form=document.getElementById('new-task-form');
const input=document.getElementById('new-task-input');
const list=document.getElementById('task-list');
const search=document.getElementById('search');
const filters=document.querySelectorAll('.filters button');
let tasks=JSON.parse(localStorage.getItem('tasks'))||[];
let currentFilter='all';
function save(){localStorage.setItem('tasks',JSON.stringify(tasks));}
function render(){list.innerHTML='';tasks.filter(t=>{
if(currentFilter==='active')return !t.completed;
if(currentFilter==='completed')return t.completed;
return true;
}).filter(t=>t.text.toLowerCase().includes(search.value.toLowerCase())).forEach(t=>{
const li=document.createElement('li');li.dataset.id=t.id;if(t.completed)li.classList.add('completed');
const span=document.createElement('span');span.textContent=t.text;span.contentEditable=true;span.addEventListener('blur',e=>{t.text=e.target.textContent;save();});
const toggle=document.createElement('input');toggle.type='checkbox';toggle.checked=t.completed;toggle.addEventListener('change',()=>{t.completed=toggle.checked;render();save();});
const del=document.createElement('button');del.textContent='✕';del.addEventListener('click',()=>{tasks=tasks.filter(item=>item.id!==t.id);render();save();});
li.append(toggle,span,del);list.append(li);
});}
filters.forEach(b=>b.addEventListener('click',()=>{filters.forEach(x=>x.classList.remove('active'));b.classList.add('active');currentFilter=b.dataset.filter;render();}));
search.addEventListener('input',render);
form.addEventListener('submit',e=>{e.preventDefault();const id=Date.now();tasks.push({id,text:input.value,completed:false});input.value='';render();save();});
render();});