'use strict';
const english=document.documentElement.lang==='en';
const tr=(ru,en)=>english?en:ru;
const languageLink=document.querySelector('.lang');
const alternate=languageLink.getAttribute('href')+(location.protocol==='file:'?'index.html':'');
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
const links=Array.from(nav.querySelectorAll('a[href^="#"]')).sort((a,b)=>document.querySelector(a.hash).offsetTop-document.querySelector(b.hash).offsetTop);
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
  document.querySelectorAll('#delegation .controls input[type="checkbox"]').forEach(c=>c.checked=false);
  price.value=1800;selectTask(n);
}
byId('reset').addEventListener('click',()=>reset());
document.querySelector('#delegation .controls').addEventListener('input',e=>{
  if(e.target===price)consent.checked=false;
  evaluate();
});
reset();

// The examples below supply fictional verifier results, never a real credential.
const sample = [
  ['human', 'current', tr('Человек', 'Person'), tr('Подтвердил отправку именно этого сообщения', 'Confirmed this exact message')],
  ['human', 'expired', tr('Человек', 'Person'), tr('Срок подтверждения истёк', 'The confirmation expired')],
  ['agent', 'current', tr('ИИ-агент', 'AI agent'), tr('Владелец проверен, поручение действует', 'Verified owner and a valid mandate')],
  ['bot', 'current', tr('Бот', 'Bot'), tr('Автоматическая публикация', 'Scheduled post')],
  ['crawler', 'current', tr('Поисковый робот', 'Search crawler'), tr('Запрос в закрытый раздел', 'Request to a private area')],
  ['unknown', 'missing', tr('Неизвестный источник', 'Unknown source'), tr('Не предоставил подтверждение', 'No evidence presented')],
  ['human', 'invalid', tr('Недействительное удостоверение', 'Invalid credential'), tr('Проверка подлинности не пройдена', 'Authenticity check failed')],
  ['human', 'current', tr('Утренний вход', 'Earlier sign-in'), tr('Новая публикация без подтверждения действия', 'New post without a fresh confirmation')],
  ['service', 'current', tr('Автослужба', 'Automated service'), tr('Уведомление от приложения', 'An application notification')]
];
const reasonText = {
  inbound:tr('Получатель закрыл доступ.', 'The recipient blocked access.'),
  evidence:tr('Нужно новое подтверждение.', 'Fresh evidence is needed.'),
  direct:tr('Подтверждены присутствие и конкретное действие. Разрешение одноразовое.', 'Presence and this exact action were confirmed. Approval is single-use.'),
  renew:tr('Запросите новое подтверждение для этого действия.', 'Request a fresh confirmation for this action.'),
  identify:tr('Сначала нужно установить тип участника. Запрос приостановлен.', 'Establish the participant type first. The request is on hold.'),
  invalid:tr('Удостоверение недействительно. Переход к гостевому доступу запрещён.', 'Invalid evidence. Guest fallback is blocked.'),
  human_only:tr('Здесь могут участвовать только люди. Доверие к владельцу не переходит программе.', 'Only people may participate. The owner’s status cannot transfer to software.'),
  machines_only:tr('Этот сервис не открыл участие для людей.', 'This service has disabled human participation.'),
  permission:tr('Получатель не разрешил этот вид автоматизации.', 'The recipient has not authorised this type of automation.'),
  automation:tr('Разрешена конкретная операция программы. Тип участника остаётся видимым.', 'The programme may perform its scoped action. Its automated role stays visible.'),
  confirm:tr('Вход в учётную запись не подтверждает отправку сообщения. Нужна проверка действия.', 'A sign-in cannot authorise this new post. Confirm the action.'),
  revoked:tr('Получатель видит отзыв. Требуется новое основание.', 'The evidence was revoked. A new basis is required.'),
  replay:tr('Подтверждение уже использовано. Повторного действия не будет.', 'Already used. No second action can take place.'),
  outbound:tr('Отправитель запретил передачу. Сообщение остаётся на устройстве.', 'The sender blocked transmission. The message stays on the device.'),
  binding:tr('Текст или адресат изменился после подтверждения.', 'The content or recipient changed after confirmation.')
};
const labels = {allow:tr('Допустить','Allow'), review:tr('Запросить проверку','Request proof'), deny:tr('Отклонить','Deny')};
let profile='human', selected=0;
const rows=sample.map(([actor,evidence,title,hint], i)=>{
  const button=document.createElement('button');
  button.type='button';
  for(const [tag,value] of [['strong',title],['small',hint],['b','']]){
    const el=document.createElement(tag);el.textContent=value;button.append(el);
  }
  button.addEventListener('click',()=>{selected=i;renderBoard();if(innerWidth<=900)byId("inspect").scrollIntoView({block:"start"})});
  byId('cases').append(button);
  return button;
});
const permissions = {
  agent:byId('permit-agent'), bot:byId('permit-bot'),
  crawler:byId('permit-crawler'), service:byId('permit-service')
};
function renderBoard(){
  byId('mixedOptions').hidden=profile!=='mixed';
  byId('machineOptions').hidden=profile!=='machine';
  const tally={allow:0,review:0,deny:0};
  rows.forEach((row,i)=>{
    const [actor,evidence,title]=sample[i];
    const verdict=decideHInP({
      profile,actor,evidence:checked('withdraw') && i===2 ? 'revoked' : evidence,
      outbound:!checked('blockSend'), inbound:true, present:i!==7, direct:i!==7,
      permitted:permissions[actor]?.checked===true, humanAccess:checked('includePeople'),
      matches:i!==0 || !checked('alter'), used:i===0 && checked('reuse'), scope:true,mandate:true
    });
    const {decision,reason}=verdict;
    tally[decision]++;
    row.dataset.status=decision;
    row.setAttribute('aria-pressed',String(i===selected));
    row.lastElementChild.textContent=labels[decision];
    if(i===selected) display('explanation',decision,labels[decision],title,reasonText[reason],decision+' / '+reason);
  });
  byId('score').textContent=tr('Допуск · Проверка · Отказ','Allow · Review · Deny')+'   '+[tally.allow,tally.review,tally.deny].join(' / ');
}
const selectProfile=bindGroup('profiles',i=>{profile=['human','mixed','machine'][i];renderBoard()});
byId('settings').addEventListener('change',e=>{
  const target={withdraw:2,alter:0,reuse:0,includePeople:0,'permit-agent':2,'permit-bot':3,'permit-crawler':4,'permit-service':8};
  selected=target[e.target.id]??selected;renderBoard();
});
function startBoard(i){
  byId('settings').querySelectorAll('input').forEach(el=>el.checked=false);
  selected=i;selectProfile(0);
}
byId('clearCases').onclick=()=>startBoard(0);
document.querySelectorAll('[data-example]').forEach(a=>a.addEventListener('click',()=>startBoard(Number(a.dataset.example))));
startBoard(0);
checklist('HInP-pilot.txt',tr('HInP · Испытания','HInP · Pilot'),[
  tr('Отключение шлюза Mixed сохраняет внутренние связи людей и машин.', 'Check both networks stay independent when Mixed is off.'),
  tr('Подтверждение владельца не открыло доступ агентам.', 'Verify that owner status gives agents no human access.'),
  tr('Повтор, изменение текста и отзыв не вызвали публикацию.', 'Test replay, edits and revocation without publishing.'),
  tr('Сравнены доли пропущенной автоматизации и отклонённых людей с контрольной группой.', 'Compare admitted automation and rejected people against a control.'),
  tr('Измерены задержка, повторные проверки и доступность альтернативы.', 'Measure delay, repeat checks and availability of an alternative.')
]);
const draft=byId('draft'),thread=byId('thread'),posted=byId('threadView');
let proof=null;
function preview(decision,heading,detail){
  display('posted',decision,labels[decision],heading,detail,
    tr('Опубликовано в этом окне · ','Posts in this window · ')+posted.childElementCount);
}
function consider(send){
  if(!draft.value.trim()){
    preview('review',tr('Введите текст','Enter a comment'),tr('Пустой комментарий не отправляется.','A comment needs text.'));
    return;
  }
  const automatic=checked('automate');
  const {reason,decision}=decideHInP({
    profile:'human',actor:automatic?'agent':'human',evidence:automatic?'current':!proof?'missing':
      (Date.now()>=proof.until?'expired':'current'),
    direct:!automatic,present:!automatic,scope:true,mandate:true,inbound:true,outbound:true,
    used:!automatic&&Boolean(proof?.used),
    matches:automatic||!proof||(proof.text===draft.value&&proof.thread===thread.value)
  });
  const result={
    evidence:[tr('Нужна проверка','Confirmation needed'),tr('Нажмите «Смоделировать проверку», затем «Отправить».','Select “Simulate confirmation”, then “Send”.')],
    replay:[tr('Повтор остановлен','Replay blocked'),reasonText.replay],
    binding:[tr('Запрос изменился','Request changed'),reasonText.binding],
    human_only:[tr('Агенту отказано','Agent denied'),reasonText.human_only],
    renew:[tr('Время истекло','Confirmation expired'),reasonText.renew],
    direct:[tr('Можно отправить','Ready to send'),tr('Условная проверка действует 60 секунд для этого текста и этой ветки. Попробуйте изменить текст.','Simulated approval covers this text and thread for 60 seconds. Try editing the text.')]
  };
  if(send&&decision==='allow'){
    proof.used=true;
    const post=document.createElement('p'), title=document.createElement('strong');
    title.textContent=thread.value;
    post.append(title,document.createElement('br'),document.createTextNode(draft.value));
    posted.prepend(post);
    preview('allow',tr('Опубликовано локально','Posted locally'),tr('Попробуйте отправить повторно с тем же подтверждением.','Try sending again with the same confirmation.'));
  }else preview(decision,...result[reason]);
}
byId('confirm').onclick=()=>{
  if(!checked('automate')&&draft.value.trim()){
    proof={text:draft.value,thread:thread.value,until:Date.now()+60000,used:false};
    const current=proof;setTimeout(()=>{if(proof===current&&!current.used)consider(false)},60010);
  }
  consider(false);
};
byId('post').onclick=()=>consider(true);
draft.oninput=thread.onchange=byId('automate').onchange=()=>consider(false);
byId('resetPost').onclick=()=>{
 proof=null;draft.value=draft.defaultValue;thread.selectedIndex=0;
 byId('automate').checked=false;posted.replaceChildren();consider(false);
};
consider(false);
function networkDecisions({netOn,netInvite,netCommand,netAlert,netFresh}){
  const gate = rule => !netOn ? 'offline' : !rule ? 'noRule' : 'allow';
  return [
    !netInvite?'noRule':netFresh?'allow':'review',
    'allow',
    'isolated',
    netOn && netCommand && !netFresh?'review':gate(netCommand),
    gate(netAlert),
    'isolated',
    'isolated'
  ];
}
const networkCases=[
  [tr('Анна → Борис','Anna → Boris'),tr('Звонок по приглашению внутри HInP','Invited call within HInP')],
  [tr('Датчик → контроллер','Sensor → controller'),tr('Телеметрия внутри машинной сети','Telemetry within the machine network')],
  [tr('Бот → личный адрес','Bot → personal address'),tr('Бот знает адрес человека','The bot knows the personal address')],
  [tr('Анна → Mixed → датчик','Anna → Mixed → sensor'),tr('Один запрос температуры и один связанный ответ','One temperature query and one matched reply')],
  [tr('Датчик → Mixed → оповещения','Sensor → Mixed → alerts'),tr('Только предупреждение о протечке с пометкой IoT','A leak warning labelled IoT only')],
  [tr('Датчик → личный чат','Sensor → private chat'),tr('Подписка на сигнал не открывает чат','Alert subscriptions cannot open a chat')],
  [tr('ИИ-агент Анны → Борис','Anna’s AI agent → Boris'),tr('Личный сеанс Анны недоступен агенту','The agent cannot inherit Anna’s personal session')]
];
const names={
  allow:tr('Разрешено','Allowed'),review:tr('Проверка','Check again'),
  offline:tr('Шлюз отключён','Gateway off'),isolated:tr('Нет маршрута','No route'),noRule:tr('Нет разрешения','No permission')
};
const toggles=Array.from(document.querySelectorAll('.netprefs input'));
function drawNetwork(){
  const rules=Object.fromEntries(toggles.map(t=>[t.id,t.checked]));
  const results=networkDecisions(rules);
  const gate = byId('gate');
  gate.disabled=false;
  gate.setAttribute('aria-pressed',String(rules.netOn));
  byId('gateLabel').textContent=rules.netOn?tr('Вкл.','On'):tr('Выкл.','Off');
  byId('gateFeedback').textContent=rules.netOn
    ? tr('В модели между сетями действуют только выбранные разрешения.', 'In this model, only approved exchanges can cross between networks.')
    : tr('Обмен между сетями остановлен. Внутренние связи сохранили свои правила.', 'Exchanges between networks stop. Each network keeps its own rules.');
  byId('netRows').replaceChildren(...networkCases.map(([name,what],j)=>{
    const row=document.createElement('div'), verdict=results[j];
    row.dataset.state=verdict;
    for(const [tag,value] of [['strong',name],['span',what],['b',names[verdict]]]){
      const cell=document.createElement(tag);cell.textContent=value;row.append(cell);
    }
    return row;
  }));
}
toggles.forEach(t=>t.onchange=drawNetwork);
byId('netRestore').onclick=()=>{toggles.forEach(t=>t.checked=true);drawNetwork()};
drawNetwork();

byId('gate').addEventListener('click',()=>{
  byId('netOn').checked=!byId('netOn').checked;
  drawNetwork();
});

const visibilityText = byId('visibilityResult');
const protectedText = visibilityText.textContent;
bindGroup('visibility',choice=>{
  visibilityText.textContent=choice===0?protectedText:tr(
    'Только выбранный профиль получает публичный значок. Он может связать публикации между собой. Согласие на показ не даёт агенту право говорить за вас.',
    'Only your chosen profile displays a badge. It may make posts easier to link. Consent to display it gives an agent no right to speak for you.'
  );
});
