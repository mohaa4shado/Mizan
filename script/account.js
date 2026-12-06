
// //////////////// 1 //////////////// تحميل البيانات والمتغيرات الأساسية
let data=[]; try{data=JSON.parse(localStorage.getItem("ninja-financial-data")||"[]");}catch(e){}
let mode="income";
let notifications=[];
let soundOn=true, notifyOn=true;

// //////////////// 2 //////////////// أدوات الوصول للعناصر وتجهيز النوافذ
const $=id=>document.getElementById(id);
const esc=s=>String(s==null?"":s).replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;","\"":"&quot;","'":"&#39;"}[c]));
const modal=$("modal"), settingsModal=$("settingsModal");

// //////////////// 3 //////////////// تحديث وعرض بيانات لوحة التحكم
function render(){
  const income=data.filter(x=>x.type==="income").reduce((s,x)=>s+x.amount,0);
  const expense=data.filter(x=>x.type==="expense").reduce((s,x)=>s+x.amount,0);
  $("income").textContent=income.toLocaleString("en-US");
  $("expenses").textContent=expense.toLocaleString("en-US");
  $("profit").textContent=(income-expense).toLocaleString("en-US");
  $("balance").textContent=(income-expense).toLocaleString("en-US");

  renderChart();
  if(!data.length){
    $("rows").innerHTML='<tr class="empty-row"><td colspan="10">لا توجد بيانات حتى الآن</td></tr>';
  }else{
    $("rows").innerHTML=data.map(x=>`
      <tr>
        <td>${esc(x.date)}</td>
        <td>${esc(x.name)}</td>
        <td dir="ltr" style="text-align:right">${esc(x.phone)}</td>
        <td style="color:${x.type==="income"?"#16813a":"#a5323a"};font-weight:800">${x.type==="income"?"إيراد":"مصروف"}</td>
        <td style="color:#16813a;font-weight:800">${x.type==="income"?x.amount.toFixed(2):""}</td>
        <td>${x.type==="income"?esc(x.description):""}</td>
        <td style="color:#a5323a;font-weight:800">${x.type==="expense"?x.amount.toFixed(2):""}</td>
        <td>${x.type==="expense"?esc(x.description):""}</td><td></td>
      </tr>`).join("");
  }
}

// //////////////// 4 //////////////// فتح نافذة إضافة عملية
function openModal(type){
  mode=type;
  $("modalTitle").textContent=type==="income"?"إضافة إيراد":"إضافة مصروف";
  $("date").value=new Date().toISOString().slice(0,10);
  $("amount").value="";
  $("description").value="";
  $("personName").value="";
  $("phone").value="";
  modal.classList.remove("hidden");
  $("amount").focus();
}
function closeModal(){modal.classList.add("hidden")}
$("incomeBtn").onclick=()=>openModal("income");
$("expenseBtn").onclick=()=>openModal("expense");
$("closeModal").onclick=closeModal;
$("cancelModal").onclick=closeModal;
modal.onclick=e=>{if(e.target===modal)closeModal()};

// //////////////// 5 //////////////// حفظ العملية الجديدة
$("form").onsubmit=e=>{
  e.preventDefault();
  const amount=Number($("amount").value);
  const description=$("description").value.trim();
  if(!amount||!description)return;
  const item={type:mode,amount,description,name:$("personName").value.trim(),phone:$("phone").value.trim(),date:$("date").value.replaceAll("-","/")};
  data.push(item);
  localStorage.setItem("ninja-financial-data",JSON.stringify(data));
  render(); closeModal();
  if(notifyOn){
    notifications.unshift({
      title:mode==="income"?"تم تسجيل إيراد جديد":"تم تسجيل مصروف جديد",
      text:`${amount.toLocaleString("en-US")} ج.م - ${description}${$("personName").value.trim()?" - "+$("personName").value.trim():""}`,
      time:new Date().toLocaleTimeString("ar-EG",{hour:"2-digit",minute:"2-digit"})
    });
    updateNotifications();
    if(soundOn) beep();
  }
  toast("تم حفظ العملية بنجاح");
};

// //////////////// 6 //////////////// إنشاء وتحديث الإشعارات
function updateNotifications(){
  $("badge").textContent=notifications.length;
  $("bellBtn").classList.toggle("new",notifications.length>0);
  $("notifyList").innerHTML=notifications.length?notifications.map(n=>`
    <div class="notification-item"><span class="dot"></span><div><b>${n.title}</b><small>${n.text} • ${n.time}</small></div></div>
  `).join(""):'<div class="empty">لا توجد إشعارات</div>';
}
$("bellBtn").onclick=()=>$("notifyPanel").classList.toggle("hidden");
document.addEventListener("click",e=>{if(!e.target.closest(".notify-wrap"))$("notifyPanel").classList.add("hidden")});
$("clearNotify").onclick=()=>{notifications=[];updateNotifications();toast("تم مسح الإشعارات")};

// //////////////// 7 //////////////// صوت التنبيه
function beep(){
  try{
    const C=window.AudioContext||window.webkitAudioContext;if(!C)return;
    const c=new C(),o=c.createOscillator(),g=c.createGain();
    o.type="sine";o.frequency.setValueAtTime(880,c.currentTime);o.frequency.exponentialRampToValueAtTime(1320,c.currentTime+.1);
    g.gain.setValueAtTime(.0001,c.currentTime);g.gain.exponentialRampToValueAtTime(.17,c.currentTime+.01);g.gain.exponentialRampToValueAtTime(.0001,c.currentTime+.22);
    o.connect(g);g.connect(c.destination);o.start();o.stop(c.currentTime+.23);
  }catch(e){}
}


localStorage.removeItem("ninja-dark-mode");
document.body.classList.remove("dark-mode");

// //////////////// 8 //////////////// التحكم في نافذة الإعدادات
$("settingsBtn").onclick=()=>settingsModal.classList.remove("hidden");
$("closeSettings").onclick=()=>settingsModal.classList.add("hidden");
settingsModal.onclick=e=>{if(e.target===settingsModal)settingsModal.classList.add("hidden")};
document.querySelectorAll(".toggle").forEach(t=>t.onclick=()=>{
  const key=t.dataset.key;
  if(key==="notify")notifyOn=!notifyOn;
  if(key==="sound")soundOn=!soundOn;
  t.classList.toggle("active");
  toast("تم تحديث الإعداد");
});

// //////////////// 9 //////////////// التحديث والطباعة
$("refreshBtn").onclick=()=>{render();toast("تم تحديث البيانات")};
$("dateArrow").onclick=()=>toast("نطاق التقرير جاهز");
$("printBtn").onclick=()=>window.print();

// //////////////// 10 //////////////// تصدير البيانات إلى Excel
$("excelBtn").onclick=()=>{
  const rows=[["التاريخ","الاسم","رقم الهاتف","نوع العملية","المبلغ","البيان"],...data.map(x=>[x.date,x.name||"",x.phone||"",x.type==="income"?"إيراد":"مصروف",x.amount,x.description])];
  const html="<table border='1'>"+rows.map(r=>"<tr>"+r.map(v=>"<td>"+String(v).replaceAll("&","&amp;").replaceAll("<","&lt;")+"</td>").join("")+"</tr>").join("")+"</table>";
  const blob=new Blob(["\ufeff<html><meta charset='UTF-8'>",html,"</html>"],{type:"application/vnd.ms-excel"});
  const a=document.createElement("a");a.href=URL.createObjectURL(blob);a.download="Ninja-Financial-Report.xls";a.click();
  toast("تم تصدير التقرير إلى Excel");
};

// //////////////// 11 //////////////// أسماء الشهور وإعدادات نطاق التاريخ
const months=["يناير","فبراير","مارس","أبريل","مايو","يونيو","يوليو","أغسطس","سبتمبر","أكتوبر","نوفمبر","ديسمبر"];
const monthNumbers=[1,2,3,4,5,6,7,8,9,10,11,12];


const fm=$("fromMonth"),tm=$("toMonth");
months.forEach((m,i)=>{fm.add(new Option(m,i+1));tm.add(new Option(m,i+1))});
fm.value="1";tm.value="12";

// //////////////// 12 //////////////// قراءة الشهر من التاريخ
function monthOf(dateStr){
  const p=String(dateStr||"").split(/[-/]/);
  return p[0].length===4?Number(p[1]):Number(p[1]);
}

// //////////////// 13 //////////////// تجهيز ورسم البيانات الشهرية
function renderChart(){
  let a=Number(fm.value)||1,b=Number(tm.value)||12;
  if(a>b)[a,b]=[b,a];
  const vals=monthNumbers.filter(m=>m>=a&&m<=b).map(m=>{
    let i=0,e=0;
    data.forEach(x=>{
      if(monthOf(x.date)!==m)return;
      if(x.type==="income")i+=Number(x.amount)||0;
      if(x.type==="expense")e+=Number(x.amount)||0;
    });
    return {m,i,e};
  });
  const max=Math.max(1,...vals.flatMap(v=>[v.i,v.e]));
  $("plot").innerHTML=vals.map(v=>`<div class="m-col"><div class="m-bars"><i class="m-bar m-inc" style="height:${v.i/max*100}%" title="إيراد ${v.i.toLocaleString("en-US")}"></i><i class="m-bar m-exp" style="height:${v.e/max*100}%" title="مصروف ${v.e.toLocaleString("en-US")}"></i></div><span class="m-label">${months[v.m-1]}</span></div>`).join("");
  document.querySelectorAll(".axis span").forEach((el,k)=>el.textContent=Math.round(max*(3-k)/3).toLocaleString("en-US"));
}


function toast(t){$("toast").textContent=t;$("toast").classList.add("show");setTimeout(()=>$("toast").classList.remove("show"),2200)}
render();
updateNotifications();

// //////////////// 14 //////////////// تخصيص سلوك الإشعارات والعمليات
const originalUpdate=updateNotifications;
function alertOperation(){
 const panel=$("notifyPanel");
 panel.classList.remove("hidden");
 $("bellBtn").classList.add("ringing");
 if(soundOn)beep();
 if(navigator.vibrate)navigator.vibrate([180,80,180]);
 setTimeout(()=>$("bellBtn").classList.remove("ringing"),900);
}
const formOriginal=$("form").onsubmit;
$("form").onsubmit=e=>{
 formOriginal(e);
 if(notifyOn)alertOperation();
};
$("bellBtn").onclick=e=>{
 e.stopPropagation();
 $("notifyPanel").classList.toggle("hidden");
};
$("notifyPanel").onclick=e=>e.stopPropagation();

// //////////////// 15 //////////////// تحديث العرض بعد تغييرات البيانات
const baseRender=render;
render=function(){
 baseRender();
 [...$("rows").querySelectorAll("tr:not(.empty-row)")].forEach((tr,i)=>{
  const td=document.createElement("td"),b=document.createElement("button");
  b.textContent="مسح";b.className="delete-operation";
  b.onclick=()=>{
   if(!confirm("هل تريد مسح هذه العملية؟"))return;
   data.splice(i,1);
   localStorage.setItem("ninja-financial-data",JSON.stringify(data));
   render();toast("تم مسح العملية");
  };
  td.appendChild(b);tr.appendChild(td);
 });
};
// //////////////// 16 //////////////// مسح جميع البيانات
$("clearData").onclick=()=>{
 if(!data.length){toast("لا توجد بيانات");return}
 if(!confirm("هل تريد مسح جميع العمليات؟"))return;
 data=[];localStorage.setItem("ninja-financial-data","[]");render();toast("تم مسح البيانات");
};
render();


fm.onchange=()=>{if(Number(fm.value)>Number(tm.value))tm.value=fm.value;renderChart()};
tm.onchange=()=>{if(Number(tm.value)<Number(fm.value))fm.value=tm.value;renderChart()};
renderChart();
