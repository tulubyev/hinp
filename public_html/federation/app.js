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

let centre=0,claim=0;
const issuers=[
 ['Яхтенный клуб','Членство подтверждено','Клуб подтверждает, что клиент состоит в нём. Сервис отдельно проверяет поручение и согласие клиента.','30 дней','запись клуба об отзыве'],
 ['Центр проверки','Участие подтверждено','Метод проверки дал положительный результат во время сеанса. Для нового действия может потребоваться новая проверка.','10 минут','статус сеанса у центра'],
 ['Сервис брони','Условия подтверждены','Сервис подтверждает цену и срок своего предложения. Клиенту ещё предстоит согласовать конкретную заявку.','15 минут','статус предложения у сервиса']
];
function verify(){
 const [name,yes,explain,term,revocation]=issuers[centre];
 const blocked=byId('suspend').checked,ok=centre===claim&&!blocked;
 const why=blocked?'Принимающий домен временно приостановил признание этого центра. Для проверки требуется другое допустимое основание.':
   claim===3?'Ни один из этих центров не может разрешить оплату за клиента. Для оплаты нужно его личное согласие.':
   'Для этого факта в примере признан другой источник — «'+issuers[claim][0]+'». Полномочия каждого источника ограничены.';
 display('recognition',ok?'allow':'deny',ok?'В пределах признания':blocked?'Признание приостановлено':'Вне полномочий',ok?yes:'Подтверждение не принято',ok?explain:why,name+' · Срок подтверждения — '+term+'. Проверка отзыва — '+revocation+'.');
}
bindGroup('issuer',n=>{centre=n;verify()});
bindGroup('claim',n=>{claim=n;verify()});
byId('suspend').addEventListener('change',verify);verify();
const appeals=[
 ['Владельцу сервиса','Прошу назвать применённое правило доступа и объяснить причину отказа. Если требуется дополнительное подтверждение, укажите, как его предоставить.'],
 ['Центру, выдавшему удостоверение','Прошу проверить факт, указанный в удостоверении, и его текущий статус. В случае ошибки прошу исправить сведения и сообщить порядок повторной проверки.'],
 ['Секретариату Федерации','Прошу проверить, соблюдена ли процедура признания центра. Прошу указать, какие подтверждения и на какой срок входят в область признания.'],
 ['Независимой коллегии через секретариат','Прошу пересмотреть ответ по обращению либо отсутствие ответа. Первоначальное обращение от [дата]. Основания для пересмотра — [описание].']
];
const chooseIssue=bindGroup('issue',n=>{
 const [to,request]=appeals[n];
 byId('recipient').textContent=to;
 const txt='Дата и номер решения — [указать]\n\n'+request+'\n\nСпособ связи для ответа — [указать].';
 byId('letter').textContent=txt;
 byId('letterSave').onclick=()=>download('HTF-review.txt',to+'\n\n'+txt);
});
chooseIssue(0);
byId('contest').addEventListener('click',()=>chooseIssue(byId('suspend').checked?2:centre===claim?1:0));
const tasks=[
 ['Домен','Определить операции и допустимые виды удостоверений.','Настроить независимую проверку ключей и статусов.','Испытать отказ, отзыв и работу без внешней аналитики.'],
 ['Центр','Описать метод подтверждения и его пределы.','Указать срок действия, адреса статусов и канал обжалования.','Подготовить контрольную выборку для независимого аудитора.'],
 ['Аудитор','Раскрыть связи и согласовать порядок отвода.','Описать независимый отбор случаев и условия доступа к сведениям.','Согласовать обезличенную сводку и перепроверку исправлений.'],
 ['Представитель пользователей','Указать группу, интересы которой вы представляете.','Проверить понятность отказов и доступность альтернативного способа проверки.','Предложить критерии пересмотра спорных решений.']
];
const chooseRole=bindGroup('role',n=>checklist('HTF-pilot.txt','HTF · '+tasks[n][0],tasks[n].slice(1)));
chooseRole(0);
