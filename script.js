
// ===== البيانات ===== 
// const QUESTIONS = [ ... ];  << نحّيناها

let QUESTIONS = [];

async function loadQuestions() {
  const res = await fetch("get_questions.php");
  QUESTIONS = await res.json();
}

// ===== أدوات =====
function shuffle(arr){
  const a = [...arr];
  for(let i=a.length-1;i>0;i--){
    const j=Math.floor(Math.random()*(i+1));
    [a[i],a[j]]=[a[j],a[i]];
  }
  return a;
}

// ===== الحالة =====
let players = [];
let questionsPerPlayer = 3;
let currentPlayerIdx = 0;
let orderPerPlayer = [];
let currentQIdxForPlayer = 0;
let timeLeft = 10;
let timer = null;
let locked = false;

// ===== عناصر DOM =====
const app = document.getElementById("app");

// ===== دالة القراءة =====
function speak(text, callback) {
  window.speechSynthesis.cancel();
  const utterance = new SpeechSynthesisUtterance(text);
  utterance.lang = 'ar-SA';
  utterance.rate = 1;
  utterance.pitch = 1;
  if(callback) utterance.onend = callback;
  window.speechSynthesis.speak(utterance);
}

// ===== صفحات =====
function renderHome() {
  app.innerHTML = `
    <div class="container">
      <h1> PunisherQuiz </h1>
      <div class="card">
        <h2>إضافة مشارك</h2>
        <input id="playerName" placeholder="اسم المشارك" />
        <input type="file" id="playerPhoto" accept="image/*"/>
        <button class="button" id="addPlayerBtn">إضافة</button>
        <div id="playersList"></div>
      </div>
      <div class="card">
        <h2>إعدادات المسابقة</h2>
        <input type="number" id="questionsCount" value="${questionsPerPlayer}" min="1" max="${QUESTIONS.length}" />
        <button class="button" id="startQuizBtn">ابدأ المسابقة</button>
      </div>
    </div>
  `;

  const nameInput = document.getElementById("playerName");
  const photoInput = document.getElementById("playerPhoto");
  const addBtn = document.getElementById("addPlayerBtn");
  const playersList = document.getElementById("playersList");
  const startBtn = document.getElementById("startQuizBtn");
  const questionsInput = document.getElementById("questionsCount");

  addBtn.onclick = () => {
    const name = nameInput.value.trim();
    if(!name) return;
    const photo = photoInput.files[0] ? URL.createObjectURL(photoInput.files[0]) : null;
    players.push({id:crypto.randomUUID(), name, photo, answers:[]});
    nameInput.value=""; photoInput.value="";
    renderPlayers();
  }

  function renderPlayers() {
    playersList.innerHTML = players.map(p => `
      <div style="display:flex;justify-content:space-between;align-items:center;">
        <div style="display:flex;align-items:center;">
          ${p.photo ? `<img src="${p.photo}" class="avatar"/>` : `<div class="avatar-fallback">${p.name[0]}</div>`}
          <span style="margin-inline-start:.5rem">${p.name}</span>
        </div>
        <button class="button" onclick="removePlayer('${p.id}')">حذف</button>
      </div>
    `).join("");
  }

  window.removePlayer = (id)=>{
    players = players.filter(p=>p.id!==id);
    renderPlayers();
  }

  questionsInput.onchange = ()=> {
    questionsPerPlayer = Math.max(1, Math.min(QUESTIONS.length, Number(questionsInput.value)));
  }

  startBtn.onclick = ()=> {
    if(players.length===0) return;
    orderPerPlayer = players.map(()=>shuffle([...Array(QUESTIONS.length).keys()]).slice(0,questionsPerPlayer));
    players = players.map(p=>({...p,answers:[]})); 
    currentPlayerIdx=0;
    currentQIdxForPlayer=0;
    renderReadyScreen();
  }
}

// ===== صفحة الاستعداد =====
function renderReadyScreen() {
  const player = players[currentPlayerIdx];
  app.innerHTML = `
    <div class="container">
      <h2>المتسابق: ${player.name}</h2>
      <div class="card enter active">
        <div style="margin-bottom:1rem;">
          ${player.photo 
            ? `<img src="${player.photo}" class="avatar"/>` 
            : `<div class="avatar-fallback">${player.name[0]}</div>`}
        </div>
        <h2>هل أنت جاهز؟</h2>
        <button class="button" onclick="startPlayerQuestions()">ابدأ</button>
      </div>
    </div>
  `;
}

// يبدأ أسئلة اللاعب الحالي
function startPlayerQuestions(){
  currentQIdxForPlayer = 0;
  if(timer) clearInterval(timer);
  timeLeft = 10;
  locked = false;
  renderQuiz();
}

// ===== صفحة المسابقة =====
function renderQuiz() {
  const player = players[currentPlayerIdx];
  const qIndex = orderPerPlayer[currentPlayerIdx][currentQIdxForPlayer];
  const question = QUESTIONS[qIndex];

  app.innerHTML = `
    <div class="container">
      <h2>لاعب: ${player.name} — سؤال ${currentQIdxForPlayer+1} من ${questionsPerPlayer}</h2>
      <div class="card enter active">
        <div id="questionText">${question.question}</div>
        <div class="answers">
          ${question.options.map((opt,idx)=>`<button class="button" id="opt${idx}" onclick="chooseAnswer(${idx})">${opt}</button>`).join("")}
        </div>
        <div class="progress-container"><div class="progress-bar" id="progressBar"></div></div>
        <div style="margin-top:0.5rem;">
          <button class="button" onclick="readQuestionAndOptions()">🔊 إعادة سماع السؤال والخيارات</button>
          <button class="button" onclick="startTimer()">ابدأ المؤقّت</button>
          <button class="button" onclick="nextStep()">السؤال التالي</button>
        </div>
        <div id="timeDisplay">${timeLeft}s</div>
      </div>
    </div>
  `;

  // قراءة السؤال والخيارات تلقائياً عند ظهور السؤال لأول مرة
  readQuestionAndOptions();
}

// ===== دالة قراءة السؤال + الخيارات =====
function readQuestionAndOptions() {
  const player = players[currentPlayerIdx];
  const qIndex = orderPerPlayer[currentPlayerIdx][currentQIdxForPlayer];
  const question = QUESTIONS[qIndex];

  // إيقاف أي قراءة سابقة
  window.speechSynthesis.cancel();

  // قراءة السؤال ثم كل الخيارات
  speak(question.question, () => {
    let i = 0;
    function readNextOption() {
      if (i < question.options.length) {
        speak(`الخيار ${i+1}: ${question.options[i]}`, () => {
          i++;
          readNextOption();
        });
      }
    }
    readNextOption();
  });
}


// اختيار إجابة
function chooseAnswer(idx){
  if(locked) return;
  locked = true;
  const player = players[currentPlayerIdx];
  const qIndex = orderPerPlayer[currentPlayerIdx][currentQIdxForPlayer];
  const question = QUESTIONS[qIndex];

  player.answers.push({
    qIndex,
    chosen: idx,
    correct: idx === question.correct
  });

  document.getElementById(`opt${idx}`).style.backgroundColor = idx===question.correct?"#4caf50":"#f44336";

  // بعد ثانية واحدة، الانتقال للسؤال التالي
  setTimeout(nextStep, 1000);
}

// المؤقّت
function startTimer(){
  const progressBar = document.getElementById("progressBar");
  if(timer) clearInterval(timer);  // تصفير المؤقّت السابق
  timeLeft = 10;                   // إعادة تعيين الوقت
  locked = false;                  // فتح إمكانية الاختيار

  // تحديث أولي للعرض
  document.getElementById("timeDisplay").innerText = `${timeLeft}s`;
  progressBar.style.width = `0%`;
  progressBar.style.background = "#10b981";

  timer = setInterval(() => {
    timeLeft--;
    document.getElementById("timeDisplay").innerText = `${timeLeft}s`;
    progressBar.style.width = `${(10-timeLeft)/10*100}%`;

    // تغيير لون عند قرب انتهاء الوقت
    if(timeLeft <= 5) progressBar.style.background = "#f87171";

    // انتهاء الوقت
    if(timeLeft <= 0){
      clearInterval(timer);
      locked = true;
      chooseAnswer(undefined); // لم يختار أي إجابة
    }
  }, 1000);
}


// الانتقال للسؤال التالي
function nextStep(){
  const player = players[currentPlayerIdx];

  if(player.answers.length <= currentQIdxForPlayer){
    const qIndex = orderPerPlayer[currentPlayerIdx][currentQIdxForPlayer];
    player.answers.push({qIndex, chosen:undefined, correct:false});
  }

  currentQIdxForPlayer++;

  if(currentQIdxForPlayer >= questionsPerPlayer){
    currentPlayerIdx++;
    currentQIdxForPlayer = 0;

    if(currentPlayerIdx >= players.length){
      renderResults();
      return;
    }

    // للاعب الجديد
    if(timer) clearInterval(timer); // إيقاف أي مؤقّت سابق
    timeLeft = 10;                  // إعادة تعيين الوقت
    locked = false;
    renderReadyScreen();
    return;
  }

  // نفس اللاعب: السؤال التالي
  if(timer) clearInterval(timer); // إيقاف المؤقّت القديم
  timeLeft = 10;                  // إعادة الوقت إلى 10 ثانية
  locked = false;
  renderQuiz();                   // إعادة عرض السؤال التالي
}

// ===== صفحة النتائج =====
function renderResults(){
  const results = players.map(p=>{
    const correct = p.answers.filter(a=>a.correct).length;
    const wrong = p.answers.length-correct;
    const percent = Math.round((correct/p.answers.length)*100);
    return {...p, correct, wrong, percent};
  });

  const bestPercent = Math.max(...results.map(r=>r.percent));
  const bestPlayers = results.filter(r=>r.percent===bestPercent);

  app.innerHTML = `
    <div class="container">
      <h2>النتائج النهائية</h2>
      ${results.map(r=>`
        <div class="card ${bestPlayers.some(bp=>bp.id===r.id)?'best-player':''}">
          <div style="display:flex;align-items:center;gap:.5rem;">
            ${r.photo?`<img src="${r.photo}" class="avatar"/>`:`<div class="avatar-fallback">${r.name[0]}</div>`}
            <div>${r.name}</div>
          </div>
          <div>صحيحة: ${r.correct}</div>
          <div>خاطئة: ${r.wrong}</div>
          <div>النسبة: ${r.percent}%</div>
        </div>
      `).join("")}
      <button class="button" onclick="renderHome()">عودة للبداية</button>
    </div>
  `;
}

// ===== بدء التطبيق =====
loadQuestions().then(() => {
  renderHome();
});
renderHome();
