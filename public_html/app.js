'use strict';
const english=document.documentElement.lang==='en';
const tr=(ru,en)=>english?en:ru;
const languageLink=document.querySelector('.lang');
const alternate=languageLink.getAttribute('href');
function linkSection(){
  const section=location.hash.slice(1);
  languageLink.href=alternate+(document.getElementById(section)?location.hash:'');
}
window.addEventListener('hashchange',linkSection);
linkSection();
const byId=id=>document.getElementById(id);
const menu=document.querySelector('.menu'), nav=byId('nav');
function setMenu(open){
  nav.classList.toggle('on',open);
  menu.setAttribute('aria-expanded',String(open));
  menu.textContent=open?tr('Закрыть', 'Close'):tr('Меню', 'Menu');
}
menu.addEventListener('click',()=>setMenu(!nav.classList.contains('on')));
document.addEventListener('click',e=>{if(!menu.contains(e.target))setMenu(false)});
document.addEventListener('keydown',e=>{if(e.key==='Escape'&&nav.classList.contains('on')){setMenu(false);menu.focus()}});
const compact=window.matchMedia('(max-width:1000px)');
compact.addEventListener?.('change',()=>setMenu(false));
document.addEventListener('focusin',e=>{
  if(nav.classList.contains('on')&&!nav.contains(e.target)&&e.target!==menu)setMenu(false);
});
const links=Array.from(nav.querySelectorAll('a[href^="#"]'));
let activeLink;
function update(){
  const item=links.filter(a=>document.querySelector(a.hash).getBoundingClientRect().top<=145).at(-1);
  if(item===activeLink)return;
  activeLink=item;
  links.forEach(a=>{
    a.classList.toggle('active',a===item);
    if(a===item)a.setAttribute('aria-current','location');
    else a.removeAttribute('aria-current');
  });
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
  const count=()=>byId('count').textContent=tr('Готово ', 'Completed ')+inputs.filter(b=>b.checked).length+tr(' из ', ' of ')+items.length;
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
  byId('sum').textContent=english?'€'+cost.toLocaleString('en-GB'):cost.toLocaleString('ru-RU')+' €';
  // This is a local decision model, not an authorization service.
  const reason=task===0?tr('Открытые цены · Гостевое правило', 'Public prices · Guest rules'):task===3?tr('Синяя метка · Ответ на запрос R7', 'Blue · Reply to request R7'):tr('Фиолетовая метка · Агент с поручением G21', 'Violet · Agent with mandate G21');
  function result(state,title,detail){
    const labels={allow:tr('Зелёный · Разрешить', 'Green · Allow'),review:tr('Жёлтый · Приостановить', 'Yellow · Pause'),deny:tr('Красный · Отклонить', 'Red · Deny')};
    display('verdict',state,labels[state],title,detail,reason);
  }
  if(task===0)return result('allow',tr('Цена доступна', 'Price available'),tr('Сервис публикует цены для всех. Даже после отзыва поручения агент может посмотреть их как гость.', 'Anyone can see public prices. Even after revocation the agent can view them as a guest.'));
  if(task===3){
    if(checked('other'))return result('deny',tr('Другой отправитель', 'Unexpected sender'),tr('Ответ может прислать только тот сервис, которому адресован запрос R7.', 'Only the service that received request R7 may reply to it.'));
    if(checked('twice'))return result('deny',tr('Лимит исчерпан', 'Reply limit reached'),tr('Один ответ на запрос R7 уже получен. Для следующего сообщения нужно отдельное основание.', 'The client already received one reply to R7. Another message requires separate permission.'));
    if(checked('stale'))return result('deny',tr('Срок истёк', 'Reply window closed'),tr('Клиент ожидал ответ 30 секунд. Сейчас для получения цены нужно повторить запрос.', 'The client waited 30 seconds. Request the price again to open a new reply window.'));
    return result('allow',tr('Ответ принят', 'Reply accepted'),tr('Клиент получил первый ответ от ожидаемого сервиса вовремя. Размер ответа укладывается в лимит 256 КиБ.', 'The expected service sent its first reply on time, within the 256 KiB limit.'));
  }
  if(revoked)return result('deny',tr('Поручение отозвано', 'Mandate revoked'),tr('Шлюз уже получил отзыв. Даже позднее согласие на заявку не вернёт агенту права по G21.', 'The gateway received the revocation. Later consent cannot restore authority under G21.'));
  if(expired)return result('deny',tr('Время вышло', 'Mandate expired'),tr('Поручение действовало 30 минут. Чтобы продолжить, потребуется новое поручение.', 'This mandate lasted 30 minutes. The agent needs a new one to continue.'));
  if(task===2)return result('deny',tr('Платить может только клиент', 'Only the customer can pay'),tr('У агента есть право на поиск и подачу заявки. Согласие на бронь не даёт ему права списать деньги.', 'The agent may search and request a booking. Booking consent gives it no right to charge the customer.'));
  if(cost>2000)return result('deny',tr('Сумма превышает лимит', 'Above the spending limit'),tr('В поручении указан предел 2 000 евро. Для этой цены нужно изменить поручение.', 'The mandate sets a €2,000 ceiling. This price requires a change to the mandate.'));
  if(!consent.checked)return result('review',tr('Ждём согласия', 'Waiting for consent'),tr('Цена в пределах лимита. Для подачи заявки клиенту осталось подтвердить выбранную яхту и точную сумму.', 'The price is within the limit. The customer must still confirm the yacht and the exact amount before the agent submits the request.'));
  result('allow',tr('Заявку можно подать', 'Ready to submit'),tr('Клиент подтвердил условия. Сервис может принять одну заявку на ', 'The customer approved the terms. The service may accept one request for ')+byId('sum').textContent+tr('. Право оплаты остаётся у клиента.', '. Only the customer can pay.'));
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
checklist('HInP-pilot.txt',tr('HInP · План испытаний двух доменов', 'HInP · Two-domain pilot checklist'),[
  tr('Два домена независимо сверили ключи и согласовали виды подтверждений.', 'Both domains independently checked the keys and agreed on the types of evidence.'),
  tr('Цена доступна гостю. Для заявки нужно согласие. Агенту запрещено платить.', 'Guests can see prices. Requests require consent. The agent cannot pay.'),
  tr('После получения отзыва позднее согласие не возобновляет полномочия.', 'Once revocation arrives, later consent cannot restore the mandate.'),
  tr('Повторный ответ и повторная заявка не приводят ко второму действию.', 'Duplicate replies and requests cause no second action.'),
  tr('Решения по локальным удостоверениям совпадают при отключении внешних служб.', 'Decisions on local credentials stay the same when external services are offline.')
]);
