'use strict';
const byId=id=>document.getElementById(id);
const menu=document.querySelector('.menu'), nav=byId('nav');
function setMenu(open){
  nav.classList.toggle('on',open);
  menu.setAttribute('aria-expanded',String(open));
  menu.textContent=open?'Закрыть':'Меню';
}
menu.addEventListener('click',()=>setMenu(!nav.classList.contains('on')));
document.addEventListener('click',e=>{if(!menu.contains(e.target))setMenu(false)});
document.addEventListener('keydown',e=>{if(e.key==='Escape'&&nav.classList.contains('on')){setMenu(false);menu.focus()}});
const links=Array.from(nav.querySelectorAll('a[href^="#"]'));
function update(){
  const item=links.filter(a=>document.querySelector(a.hash).getBoundingClientRect().top<=145).at(-1);
  links.forEach(a=>a.classList.toggle('active',a===item));
}
window.addEventListener('scroll',update,{passive:true});
update();
function bindGroup(id,handler){
  const btns=Array.from(byId(id).querySelectorAll('button'));
  const select=n=>{btns.forEach((b,j)=>b.setAttribute('aria-pressed',String(n===j)));handler(n)};
  btns.forEach((b,j)=>b.addEventListener('click',()=>select(j)));
  return select;
}
function download(name,text){
  const a=document.createElement('a');
  a.href=URL.createObjectURL(new Blob(['\ufeff',text],{type:'text/plain;charset=utf-8'}));
  a.download=name;document.body.appendChild(a);a.click();a.remove();
  setTimeout(()=>URL.revokeObjectURL(a.href),3000);
}
function display(box,status,code,title,reason,detail){
  const el=byId(box);
  el.dataset.status=status;
  [code,title,reason,detail].forEach((value,i)=>el.children[i].textContent=value);
}
function checklist(file,title,items){
  const checks=byId('checks');checks.replaceChildren();
  const inputs=items.map(text=>{
    const label=document.createElement('label'),input=document.createElement('input');
    input.type='checkbox';label.append(input,document.createTextNode(text));checks.append(label);return input;
  });
  const count=()=>byId('count').textContent='Готово '+inputs.filter(b=>b.checked).length+' из '+items.length;
  count();checks.onchange=count;
  byId('save').onclick=()=>download(file,title+'\n\n'+items.map((s,i)=>(inputs[i].checked?'[x] ':'[ ] ')+s).join('\n')+'\n');
}

let task=1;
const checked=id=>byId(id).checked;
const price=byId('price'),consent=byId('consent');
function evaluate(){
  const revoked=checked('revoked'), expired=checked('expired');
  const cost=Number(price.value);
  byId('pricing').hidden=task!==1;byId('conditions').hidden=task===3;byId('reply').hidden=task!==3;
  byId('sum').textContent=new Intl.NumberFormat('ru-RU').format(cost)+' €';
  // This is a local decision model, not an authorization service.
  const reason=task===0?'Открытые цены · Гостевое правило':task===3?'Синяя метка · Ответ на запрос R7':'Фиолетовая метка · Агент с поручением G21';
  function result(state,title,detail){
    const labels={allow:'Зелёный · Разрешить',review:'Жёлтый · Приостановить',deny:'Красный · Отклонить'};
    display('verdict',state,labels[state],title,detail,reason);
  }
  if(task===0)return result('allow','Цена доступна','Сервис публикует цены для всех. Даже после отзыва поручения агент может посмотреть их как гость.');
  if(task===3){
    if(checked('other'))return result('deny','Другой отправитель','Ответ может прислать только тот сервис, которому адресован запрос R7.');
    if(checked('twice'))return result('deny','Лимит исчерпан','Один ответ на запрос R7 уже получен. Для следующего сообщения нужно отдельное основание.');
    if(checked('stale'))return result('deny','Срок истёк','Клиент ожидал ответ 30 секунд. Сейчас для получения цены нужно повторить запрос.');
    return result('allow','Ответ принят','Клиент получил первый ответ от ожидаемого сервиса вовремя. Размер ответа укладывается в лимит 256 КиБ.');
  }
  if(revoked)return result('deny','Поручение отозвано','Шлюз уже получил отзыв. Даже позднее согласие на заявку не вернёт агенту права по G21.');
  if(expired)return result('deny','Время вышло','Поручение действовало 30 минут. Чтобы продолжить, потребуется новое поручение.');
  if(task===2)return result('deny','Платить может только клиент','У агента есть право на поиск и подачу заявки. Согласие на бронь не даёт ему права списать деньги.');
  if(cost>2000)return result('deny','Сумма превышает лимит','В поручении указан предел 2 000 евро. Для этой цены нужно изменить поручение.');
  if(!consent.checked)return result('review','Ждём согласия','Цена в пределах лимита. Для подачи заявки клиенту осталось подтвердить выбранную яхту и точную сумму.');
  result('allow','Заявку можно подать','Клиент подтвердил условия. Сервис может принять одну заявку на '+byId('sum').textContent+'. Право оплаты остаётся у клиента.');
}
const selectTask=bindGroup('tasks',n=>{task=n;evaluate()});
function reset(n=1){
  document.querySelectorAll('.controls input[type="checkbox"]').forEach(c=>c.checked=false);
  price.value=1800;selectTask(n);
}
byId('reset').addEventListener('click',()=>reset());
document.querySelectorAll('[data-example]').forEach(a=>a.addEventListener('click',()=>reset(+a.dataset.example)));
document.querySelector('.controls').addEventListener('input',e=>{
  if(e.target===price)consent.checked=false;
  evaluate();
});
reset();
checklist('HInP-pilot.txt','HInP · План испытаний двух доменов',[
  'Два домена независимо сверили ключи и согласовали виды подтверждений.',
  'Цена доступна гостю. Для заявки нужно согласие. Агенту запрещено платить.',
  'После получения отзыва позднее согласие не возобновляет полномочия.',
  'Повторный ответ и повторная заявка не приводят ко второму действию.',
  'Решения по локальным удостоверениям совпадают при отключении внешних служб.'
]);
