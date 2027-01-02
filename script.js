// ==========================================
// 1. إعدادات Firebase
// ==========================================
import { initializeApp } from "https://www.gstatic.com/firebasejs/10.8.0/firebase-app.js";
import { getFirestore, doc, setDoc } from "https://www.gstatic.com/firebasejs/10.8.0/firebase-firestore.js";

const firebaseConfig = {
    apiKey: "AIzaSyCoDLpvPnJ58aL8-pHwHtMBMgRdZY6NVgU",
    authDomain: "nurseed-c2aa4.firebaseapp.com",
    projectId: "nurseed-c2aa4",
    storageBucket: "nurseed-c2aa4.firebasestorage.app",
    messagingSenderId: "593899467317",
    appId: "1:593899467317:web:ee5a1e029f0afeee70b77c"
};

const app = initializeApp(firebaseConfig);
const db = getFirestore(app);

const userName = localStorage.getItem('userName') || localStorage.getItem('userFullName');
if (!userName) window.location.href = "index.html";

function normalizeName(name) {
    return name.trim().replace(/\s+/g, ' ').replace(/\s/g, '_').toLowerCase();
}

// ==========================================
// 2. نظام الحفظ الآمن مع إعادة المحاولة الصامتة
// ==========================================
function enqueueSync(extra) {
    let queue = JSON.parse(localStorage.getItem('pendingSync') || '[]');
    queue.push(extra);
    localStorage.setItem('pendingSync', JSON.stringify(queue));
}

async function flushPendingSync() {
    let queue = JSON.parse(localStorage.getItem('pendingSync') || '[]');
    if (!queue.length) return;
    const remaining = [];
    for (const item of queue) {
        try {
            await setDoc(doc(db, "nurseed_accounts", normalizeName(userName)), {
                fullName: userName,
                ...item,
                lastUpdate: new Date().toISOString()
            }, { merge: true });
        } catch (e) {
            remaining.push(item);
        }
    }
    localStorage.setItem('pendingSync', JSON.stringify(remaining));
}

async function saveToFirebase(extra) {
    try {
        await setDoc(doc(db, "nurseed_accounts", normalizeName(userName)), {
            fullName: userName,
            ...extra,
            lastUpdate: new Date().toISOString()
        }, { merge: true });
        flushPendingSync();
    } catch (e) {
        enqueueSync(extra);
    }
}

window.addEventListener('online', flushPendingSync);

// ==========================================
// 3. الاستبيان الديموغرافي
// ==========================================
const surveyAxes = [
    {
        title: "المحور الأول: المعلومات الديموغرافية",
        questions: [
            { id: "q1", text: "1. العمر (سنة):", type: "number" },
            { id: "q2", text: "2. المستوى التعليمي:", type: "options", options: ["غير متعلمة", "إعدادية أو أقل", "دبلوم", "بكالوريوس", "دراسات عليا"] },
            { id: "q3", text: "3. ما تخصصك الدراسي أو المهني؟", type: "text" },
            { id: "q4", text: "4. الحالة الاجتماعية:", type: "options", options: ["عزباء", "متزوجة", "مطلقة", "أرملة"] },
            { id: "q5", text: "5. الحالة الاقتصادية (الدخل الشهري):", type: "options", options: ["لا يكفي", "يكفي إلى حد ما", "يكفي"] },
            { id: "q6", text: "6. السكن:", type: "options", options: ["مركز المدينة", "قرية أو أرياف"] }
        ]
    },
    {
        title: "المحور الثاني: التاريخ الطبي والنسائي",
        questions: [
            { id: "q7", text: "7. ما مدة دورتك الشهرية؟", type: "options", options: ["أقل من 28 يوماً", "من 28 إلى 35 يوماً", "أكثر من 35 يوماً"] },
            { id: "q8", text: "8. هل دورتك الشهرية منتظمة؟", type: "options", options: ["نعم", "لا"] },
            { id: "q9", text: "9. ما مدة نزيف الدورة الشهرية لديك؟", type: "options", options: ["أقل من 5 أيام", "من 5 إلى 7 أيام", "أكثر من 7 أيام"] },
            { id: "q10", text: "10. كم عدد مرات الحمل لديك؟", type: "number" },
            { id: "q11", text: "11. كم عدد مرات الإجهاض لديك؟", type: "number" },
            { id: "q12", text: "12. هل تستخدمين موانع حمل هرمونية لتنظيم الدورة الشهرية؟", type: "options", options: ["نعم", "لا"] },
            { id: "q12b", text: "إذا كانت الإجابة نعم، فما نوع مانع الحمل الهرموني المستخدم؟", type: "options", options: ["حبوب منع الحمل", "الإبرة", "الشريحة", "اللولب الهرموني", "اللصقة الهرمونية"] },
            { id: "q13", text: "13. هل يوجد تاريخ عائلي للإصابة بمتلازمة تكيس المبايض الأيضي؟", type: "options", options: ["نعم", "لا"] },
            { id: "q14", text: "14. هل تم تشخيصك سابقاً بمتلازمة تكيس المبايض الأيضي من قبل طبيب؟", type: "options", options: ["نعم", "لا"] },
            { id: "q15", text: "15. هل سمعت من قبل عن متلازمة تكيس المبايض الأيضي؟", type: "options", options: ["نعم", "لا"] },
            { id: "q16", text: "16. إذا كانت الإجابة نعم، فما مصدر معلوماتك عن متلازمة تكيس المبايض الأيضي؟ (يمكن اختيار أكثر من إجابة)", type: "multi", options: ["مواقع التواصل الاجتماعي", "الإنترنت", "الطبيب أو الكادر الصحي", "المحاضرات الدراسية", "الأهل أو الصديقات", "مصدر آخر"] }
        ]
    }
];

let currentSurveyAxis = 0;
let surveyAnswersStore = JSON.parse(localStorage.getItem('surveyAnswers')) || {};
const HIDDEN_IF_SINGLE = ["q10", "q11", "q12", "q12b"];

// ==========================================
// 4. الوحدات الستة
// ==========================================
const unitsData = {
    1: {
        num: 1, title: "المعرفة العامة", subtitle: "ما هي متلازمة تكيس المبايض الأيضي؟",
        thumb: "file_00000000fc289210abee84a1700ecda8.png", videoId: "zk7ST7yrr60",
        preTest: [
            { q: "ما المقصود بمتلازمة تكيس المبايض الأيضي؟", options: ["مرض يصيب الرحم فقط ويؤثر في نزول الدورة الشهرية.", "حالة صحية ترتبط باضطراب الهرمونات، وقد تؤثر في الدورة الشهرية وصحة الجسم.", "حالة تصيب النساء بعد انقطاع الطمث فقط.", "مرض معدٍ ينتقل من امرأة إلى أخرى."], correct: 1 },
            { q: "هل يمكن أن تصاب المرأة بمتلازمة تكيس المبايض الأيضي حتى لو كان وزنها طبيعياً؟", options: ["لا، تحدث المتلازمة لدى النساء ذوات الوزن الزائد فقط.", "تحدث المتلازمة لدى النساء اللواتي يعانين من السمنة الشديدة فقط.", "نعم، يمكن أن تحدث الإصابة لدى النساء بمختلف الأوزان."], correct: 2 },
            { q: "هل تظهر الأعراض نفسها لدى جميع النساء المصابات بمتلازمة تكيس المبايض الأيضي؟", options: ["لا، تختلف الأعراض من امرأة إلى أخرى من حيث النوع والشدة.", "نعم، تظهر الأعراض نفسها وبالشدة ذاتها لدى جميع المصابات.", "تظهر الأعراض فقط لدى النساء اللواتي يعانين من زيادة الوزن."], correct: 0 },
            { q: "هل تعني الإصابة بمتلازمة تكيس المبايض الأيضي أن المرأة لا تستطيع الحمل مطلقاً؟", options: ["نعم، تمنع المتلازمة حدوث الحمل بصورة نهائية.", "لا، قد تواجه بعض النساء صعوبة في الحمل، لكن يمكن أن يحدث الحمل مع المتابعة والعلاج المناسبين.", "لا تؤثر المتلازمة في الخصوبة أو فرص الحمل مطلقاً."], correct: 1 }
        ]
    },
    2: {
        num: 2, title: "الأعراض والعلامات", subtitle: "التعرف على الأعراض الشائعة",
        thumb: "file_00000000a6d891f4b414ba4cc49001a4.png", videoId: "2kUaIrCszxU",
        preTest: [
            { q: "أي من الأعراض التالية قد يظهر عند المرأة المصابة بمتلازمة تكيس المبايض الأيضي؟", options: ["زيادة نمو الشعر في الوجه أو الجسم.", "عدم انتظام الدورة الشهرية.", "ظهور حب الشباب أو تساقط شعر الرأس.", "جميع ما سبق."], correct: 3 },
            { q: "أي من الحالات التالية قد تستدعي مراجعة الطبيب لتقييم احتمال الإصابة بمتلازمة تكيس المبايض الأيضي؟", options: ["تأخر الدورة الشهرية أو عدم انتظامها بصورة متكررة.", "انتظام الدورة الشهرية دون وجود أعراض أخرى.", "حدوث تغير عابر في موعد الدورة لمرة واحدة فقط."], correct: 0 },
            { q: "هل يمكن أن تواجه بعض النساء المصابات بمتلازمة تكيس المبايض الأيضي صعوبة في التحكم بالوزن؟", options: ["لا، لا توجد أي علاقة بين المتلازمة وتنظيم الوزن.", "لا، لأن تأثير المتلازمة يقتصر على الدورة الشهرية فقط.", "نعم، قد تواجه بعض النساء صعوبة في التحكم بالوزن."], correct: 2 },
            { q: "إذا لم تظهر على المرأة أعراض واضحة فهل يعني ذلك بالضرورة أنها غير مصابة بمتلازمة تكيس المبايض الأيضي؟", options: ["نعم، عدم ظهور الأعراض ينفي الإصابة بالمتلازمة.", "لا، فقد تكون بعض الأعراض خفيفة أو غير واضحة."], correct: 1 },
            { q: "هل يمكن أن تسبب اضطرابات الغدة الدرقية أعراضاً تشبه أعراض متلازمة تكيس المبايض الأيضي مثل عدم انتظام الدورة الشهرية؟", options: ["لا", "في بعض الأحيان", "نعم"], correct: 2 }
        ]
    },
    3: {
        num: 3, title: "التشخيص والفحوصات", subtitle: "الطرق التشخيصية والفحوصات",
        thumb: "file_000000002dfc91f48a4795a3f62d0d4c.png", videoId: "gjN-AsNBjL8",
        preTest: [
            { q: "كيف تعرف المرأة إذا كانت مصابة بمتلازمة تكيس المبايض الأيضي؟", options: ["من خلال ملاحظة زيادة الوزن فقط.", "من خلال عدم انتظام الدورة الشهرية وحده دون الحاجة إلى تقييم طبي.", "من خلال إجراء تصوير بالموجات فوق الصوتية فقط في جميع الحالات.", "من خلال مراجعة الطبيب لتقييم الأعراض والتاريخ الصحي وإجراء الفحوصات المناسبة."], correct: 3 },
            { q: "ما الفحوصات التي قد يستخدمها الطبيب لتقييم متلازمة تكيس المبايض الأيضي؟", options: ["قياس الوزن والطول فقط.", "إجراء تحاليل هرمونية وأيضية، وقد يُستخدم التصوير بالموجات فوق الصوتية عند الحاجة.", "إجراء فحص للدم دون تقييم الأعراض أو التاريخ الصحي.", "الاعتماد على التصوير بالموجات فوق الصوتية وحده في جميع الحالات."], correct: 1 },
            { q: "هل تحتاج كل امرأة يشتبه بإصابتها بمتلازمة تكيس المبايض الأيضي إلى إجراء تصوير بالموجات فوق الصوتية للمبايض؟", options: ["لا، قد يتم التشخيص دون التصوير إذا توافرت المعايير التشخيصية الأخرى.", "نعم، التصوير ضروري في جميع الحالات دون استثناء.", "لا، لأن التصوير بالموجات فوق الصوتية لا يفيد في تقييم المبايض."], correct: 0 },
            { q: "ماذا ينبغي على المرأة فعله عند ملاحظة تأخر الدورة الشهرية باستمرار أو ظهور أعراض قد تشير إلى متلازمة تكيس المبايض الأيضي؟", options: ["تجاهل الأعراض ما دامت لا تسبب ألماً شديداً.", "استخدام أدوية لتنظيم الدورة دون استشارة طبية.", "طلب التقييم الطبي لتحديد السبب وإجراء الفحوصات اللازمة.", "الاعتماد على المعلومات المتداولة في مواقع التواصل لتحديد التشخيص."], correct: 2 }
        ]
    },
    4: {
        num: 4, title: "الرعاية والعلاج", subtitle: "الخيارات العلاجية والعناية الصحية",
        thumb: "file_0000000043a49210939870449340e85e.png", videoId: "wB9PLF0uSxI",
        preTest: [
            { q: "أي من التدابير التالية يُعد جزءاً من الرعاية الصحية للمرأة المصابة بمتلازمة تكيس المبايض الأيضي؟", options: ["إهمال الأعراض وعدم مراجعة الطبيب.", "اتباع نظام غذائي متوازن وممارسة النشاط البدني بانتظام.", "الاعتماد على الأدوية دون الالتزام بالتوجيهات الصحية.", "تجنب النشاط البدني بصورة تامة."], correct: 1 },
            { q: "هل يوجد علاج واحد يناسب جميع النساء المصابات بمتلازمة تكيس المبايض الأيضي؟", options: ["نعم، يوجد علاج موحد يناسب جميع الحالات.", "لا يوجد أي علاج أو وسيلة للسيطرة على أعراض المتلازمة.", "يختلف العلاج وفق الأعراض والحالة الصحية واحتياجات كل امرأة."], correct: 2 },
            { q: "ما أهمية التثقيف الصحي للمرأة المصابة بمتلازمة تكيس المبايض الأيضي؟", options: ["تمكينها من تشخيص المتلازمة بنفسها دون مراجعة الطبيب.", "الاستغناء عن الفحوصات والمتابعة الطبية.", "الاعتماد على العلاج الدوائي فقط دون الاهتمام بنمط الحياة.", "مساعدتها على فهم الحالة والتعرف على الأعراض وطرق العناية الصحية والمتابعة."], correct: 3 },
            { q: "ما الهدف الأساسي من المتابعة الصحية المنتظمة للمرأة المصابة بمتلازمة تكيس المبايض الأيضي؟", options: ["إيقاف العلاج بمجرد تحسن أحد الأعراض.", "إجراء الفحوصات بصورة عشوائية دون ارتباط بالحالة الصحية.", "الاكتفاء بمتابعة الوزن دون تقييم بقية الأعراض والمؤشرات الصحية.", "متابعة الأعراض وتقييم الاستجابة للخطة العلاجية وتعديلها عند الحاجة."], correct: 3 }
        ]
    },
    5: {
        num: 5, title: "التأثيرات الهرمونية", subtitle: "الهرمونات والغدد الصماء",
        thumb: "file_00000000ba8c91f4a9e0839362dcfd20.png", videoId: "5RCGPHGNI4A",
        preTest: [
            { q: "هل يمكن أن تؤثر متلازمة تكيس المبايض الأيضي في الحالة النفسية ونوعية حياة المرأة؟", options: ["لا", "في بعض الأحيان", "نعم"], correct: 2 },
            { q: "تساعد المتابعة الصحية المنتظمة المرأة المصابة بمتلازمة تكيس المبايض الأيضي على متابعة التغيرات الهرمونية والصحية واكتشاف المشكلات المحتملة مبكراً.", options: ["خطأ", "صحيح"], correct: 1 },
            { q: "لا توجد علاقة بين مقاومة الإنسولين لدى بعض النساء المصابات بمتلازمة تكيس المبايض الأيضي وزيادة إنتاج الأندروجينات (الهرمونات الذكرية).", options: ["خطأ", "صحيح"], correct: 0 },
            { q: "قد تؤدي زيادة الأندروجينات لدى بعض النساء المصابات بمتلازمة تكيس المبايض الأيضي إلى ظهور حب الشباب وزيادة نمو الشعر غير المرغوب فيه.", options: ["خطأ", "صحيح"], correct: 1 },
            { q: "قد تتشابه بعض أعراض ارتفاع هرمون البرولاكتين مع بعض أعراض متلازمة تكيس المبايض الأيضي، مثل اضطرابات الدورة الشهرية.", options: ["صحيح", "خطأ"], correct: 0 },
            { q: "قد تؤثر الاضطرابات المستمرة في مستويات الكورتيزول في التوازن الهرموني وانتظام الدورة الشهرية.", options: ["خطأ", "صحيح"], correct: 1 },
            { q: "قد تؤثر الاضطرابات الهرمونية المصاحبة لمتلازمة تكيس المبايض الأيضي في نمو ونضج البويضات مما قد يؤدي إلى صعوبات في الخصوبة لدى بعض النساء.", options: ["صحيح", "خطأ"], correct: 0 }
        ]
    },
    6: {
        num: 6, title: "المعرفة بالجانب الأيضي", subtitle: "مقاومة الإنسولين والمخاطر الأيضية",
        thumb: "file_0000000063f892109567962fb76e7ebb.png", videoId: "zk7ST7yrr60",
        preTest: [
            { q: "هل ترتبط مقاومة الإنسولين لدى النساء المصابات بمتلازمة تكيس المبايض الأيضي بزيادة خطر الإصابة بمرض السكري من النوع الثاني؟", options: ["لا", "نعم"], correct: 1 },
            { q: "تعد مقاومة الإنسولين من العوامل الأيضية التي قد ترتبط بمتلازمة تكيس المبايض الأيضي، وقد تؤثر في قدرة الجسم على تنظيم مستوى السكر في الدم.", options: ["صحيح", "خطأ"], correct: 0 },
            { q: "يعد تراكم الدهون في منطقة البطن مؤشراً قد يرتبط بزيادة المخاطر الأيضية لدى بعض النساء المصابات بمتلازمة تكيس المبايض الأيضي حتى عند عدم وجود سمنة واضحة.", options: ["خطأ", "صحيح"], correct: 1 },
            { q: "قد يساعد اتباع نمط حياة صحي يتضمن التغذية المتوازنة والنشاط البدني المنتظم، على تحسين حساسية الجسم للإنسولين لدى بعض النساء المصابات بمتلازمة تكيس المبايض الأيضي.", options: ["صحيح", "خطأ"], correct: 0 },
            { q: "هل يمكن أن ترتبط متلازمة تكيس المبايض الأيضي بزيادة خطر الإصابة باضطرابات أيضية مثل ارتفاع سكر الدم واضطراب مستويات الدهون؟", options: ["لا", "نعم"], correct: 1 }
        ]
    }
};
for (let i = 1; i <= 6; i++) unitsData[i].postTest = JSON.parse(JSON.stringify(unitsData[i].preTest));

let currentUnit = 0, player = null, currentMode = 'full';

// ==========================================
// 5. الدوال العامة والمشاركة
// ==========================================
window.toggleSidebar = () => {
    const sb = document.getElementById('sidebar');
    const mc = document.querySelector('.main-content');
    if (window.innerWidth > 900) {
        sb.classList.toggle('collapsed');
        mc.classList.toggle('expanded');
    } else {
        sb.classList.toggle('active');
    }
};

window.toggleDarkMode = () => document.body.classList.toggle('dark-mode');
window.logout = () => { localStorage.clear(); window.location.href = "index.html"; };

window.sharePageUrl = function(title) {
    const url = window.location.href;
    if (navigator.share) navigator.share({ title: title || 'NURSEED', url }).catch(console.error);
    else { navigator.clipboard.writeText(url); alert("✅ تم نسخ رابط الصفحة!"); }
};
window.shareUnitLink = function(unitId) {
    const u = unitsData[unitId];
    const shareUrl = `${window.location.origin + window.location.pathname}#unit-${unitId}`;
    const text = `🌟 وحدة (${u.num}): ${u.title} - متلازمة تكيس المبايض الأيضي\n${shareUrl}`;
    if (navigator.share) navigator.share({ title: `وحدة ${u.title}`, text, url: shareUrl }).catch(console.error);
    else { navigator.clipboard.writeText(text); alert("✅ تم نسخ رابط الوحدة!"); }
};
window.shareCurrentUnitFromPopup = () => { if (currentUnit) window.shareUnitLink(currentUnit); };

// ==========================================
// 6. الاستبيان (مصحح جذرياً: بدون إعادة رسم تفقد النصوص)
// ==========================================
function shouldHideQuestion(qId) {
    const isSingle = surveyAnswersStore.q4 === "عزباء";
    if (isSingle && HIDDEN_IF_SINGLE.includes(qId)) return true;
    if (qId === "q12b" && surveyAnswersStore.q12 !== "نعم") return true;
    if (qId === "q16" && surveyAnswersStore.q15 !== "نعم") return true;
    return false;
}

// ✅ تطبيق الإخفاء/الإظهار بدون إعادة بناء المحور
function applyConditionalVisibility() {
    const axis = surveyAxes[currentSurveyAxis];
    axis.questions.forEach(q => {
        const card = document.getElementById(`card_${q.id}`);
        if (!card) return;
        if (shouldHideQuestion(q.id)) {
            card.style.display = 'none';
        } else {
            card.style.display = 'block';
        }
    });
}

function renderSurveyAxis() {
    const axis = surveyAxes[currentSurveyAxis];
    const container = document.getElementById('surveyAxisContainer');
    let html = `<h3 style="color:var(--primary); margin-bottom:15px; font-weight:700;">${axis.title}</h3>`;

    axis.questions.forEach((q) => {
        html += `<div class="question-card" id="card_${q.id}"><div class="question-label"><span class="q-badge"><i class="fas fa-question"></i></span>${q.text}</div>`;
        if (q.type === "text" || q.type === "number") {
            const val = surveyAnswersStore[q.id] || "";
            html += `<input type="${q.type}" id="s_${q.id}" value="${val}" placeholder="أدخل الإجابة هنا..." oninput="saveSurveyInput('${q.id}', this.value)">`;
        } else if (q.type === "options") {
            html += `<div class="options-grid">`;
            q.options.forEach((opt) => {
                const checked = surveyAnswersStore[q.id] === opt ? "checked" : "";
                html += `<label class="option-pill ${checked ? 'selected' : ''}"><input type="radio" name="s_${q.id}" value="${opt}" ${checked} onchange="selectSurveyOption('${q.id}', this)"> ${opt}</label>`;
            });
            html += `</div>`;
        } else if (q.type === "multi") {
            const arr = surveyAnswersStore[q.id] || [];
            html += `<div class="options-grid">`;
            q.options.forEach((opt) => {
                const checked = arr.includes(opt) ? "checked" : "";
                html += `<label class="option-pill ${checked ? 'selected' : ''}"><input type="checkbox" name="s_${q.id}" value="${opt}" ${checked} onchange="selectSurveyOption('${q.id}', this)"> ${opt}</label>`;
            });
            html += `</div>`;
        }
        html += `</div>`;
    });

    container.innerHTML = html;

    // ✅ إخفاء الأسئلة الشرطية فوراً بعد الرسم الأولي
    applyConditionalVisibility();

    document.getElementById('surveyPrevBtn').style.display = currentSurveyAxis === 0 ? 'none' : 'inline-flex';
    document.getElementById('surveyNextBtn').innerHTML = currentSurveyAxis === 0 ? 'التالي إلى المحور الثاني <i class="fas fa-arrow-left"></i>' : 'إرسال الاستبيان وفتح الوحدات <i class="fas fa-check"></i>';
}

// ✅ حفظ فوري لأي حقل نصي/رقمي أثناء الكتابة
window.saveSurveyInput = function(qId, value) {
    surveyAnswersStore[qId] = value;
    localStorage.setItem('surveyAnswers', JSON.stringify(surveyAnswersStore));
};

window.selectSurveyOption = function(qId, inputEl) {
    const qObj = findSurveyQuestion(qId);
    const parentLabel = inputEl.closest('label');
    if (qObj.type === 'options') {
        // إزالة التحديد عن بقية الخيارات في نفس السؤال فقط
        parentLabel.parentElement.querySelectorAll('.option-pill').forEach(l => l.classList.remove('selected'));
        parentLabel.classList.add('selected');
        surveyAnswersStore[qId] = inputEl.value;

        // تنظيف الإجابات عند تغيير الاختيارات الشرطية
        if (qId === 'q4' && inputEl.value === 'عزباء') {
            HIDDEN_IF_SINGLE.forEach(id => {
                delete surveyAnswersStore[id];
                // إزالة أي اختيار سابق مخفي
                const card = document.getElementById(`card_${id}`);
                if (card) card.querySelectorAll('input').forEach(inp => inp.checked = false);
            });
        }
        if (qId === 'q12' && inputEl.value !== 'نعم') {
            delete surveyAnswersStore['q12b'];
            const card = document.getElementById('card_q12b');
            if (card) card.querySelectorAll('input').forEach(inp => inp.checked = false);
        }
        if (qId === 'q15' && inputEl.value !== 'نعم') {
            delete surveyAnswersStore['q16'];
            const card = document.getElementById('card_q16');
            if (card) card.querySelectorAll('input').forEach(inp => inp.checked = false);
        }
    } else {
        parentLabel.classList.toggle('selected', inputEl.checked);
        let arr = surveyAnswersStore[qId] || [];
        if (inputEl.checked) { if (!arr.includes(inputEl.value)) arr.push(inputEl.value); }
        else arr = arr.filter(v => v !== inputEl.value);
        surveyAnswersStore[qId] = arr;
    }
    localStorage.setItem('surveyAnswers', JSON.stringify(surveyAnswersStore));

    // ✅ تطبيق الإخفاء/الإظهار فقط، بدون إعادة رسم المحور
    applyConditionalVisibility();
};

function findSurveyQuestion(qId) {
    for (const axis of surveyAxes) for (const q of axis.questions) if (q.id === qId) return q;
    return null;
}

function collectCurrentAxisValues() {
    const axis = surveyAxes[currentSurveyAxis];
    axis.questions.forEach(q => {
        if (shouldHideQuestion(q.id)) { delete surveyAnswersStore[q.id]; return; }
        if (q.type === 'text' || q.type === 'number') {
            const el = document.getElementById(`s_${q.id}`);
            if (el) surveyAnswersStore[q.id] = el.value.trim();
        }
    });
    localStorage.setItem('surveyAnswers', JSON.stringify(surveyAnswersStore));
}

window.nextSurveyAxis = async function() {
    collectCurrentAxisValues();
    if (currentSurveyAxis === 0) {
        currentSurveyAxis = 1;
        renderSurveyAxis();
        document.querySelector('.survey-wrapper')?.scrollIntoView({ behavior: 'smooth' });
    } else {
        localStorage.setItem('surveyAnswers', JSON.stringify(surveyAnswersStore));
        localStorage.setItem('surveyDone', 'true');
        await saveToFirebase({ surveyDone: 'true', surveyAnswers: surveyAnswersStore });

        document.getElementById('surveyContainer').style.display = 'none';
        const preNotice = document.getElementById('preSurveyNotice');
        if (preNotice) preNotice.style.display = 'none';
        const guideSection = document.getElementById('unitsGuideSection');
        if (guideSection) guideSection.style.display = 'block';
        document.getElementById('unitsGrid').style.display = 'grid';
        renderUnits();
        updateProgress();
    }
};

window.prevSurveyAxis = function() {
    collectCurrentAxisValues();
    if (currentSurveyAxis > 0) { currentSurveyAxis--; renderSurveyAxis(); }
};

// ==========================================
// 7. الوحدات الستة + المراجعة + مشاهدة الفيديو
// ==========================================
function renderUnits() {
    const grid = document.getElementById('unitsGrid');
    let completed = JSON.parse(localStorage.getItem('pmos_completed')) || [];
    let html = "";
    for (let i = 1; i <= 6; i++) {
        const u = unitsData[i];
        const isDone = completed.includes(i);
        html += `<div class="unit-card ${isDone ? 'completed' : ''}" id="unit-${i}">
            <div class="unit-num-badge">${u.num}</div>
            ${isDone ? `<div class="unit-completed-badge"><i class="fas fa-check-circle"></i> مكتملة</div>` : ''}
            <img src="${u.thumb}" class="unit-thumb" alt="${u.title}">
            <h3>${u.title}</h3>
            <p>${u.subtitle}</p>
            <div class="unit-card-actions">
                <button class="start-btn" onclick="${isDone ? `reviewCompletedUnit(${i})` : `openUnit(${i})`}">
                    <i class="fas ${isDone ? 'fa-eye' : 'fa-play'}"></i> ${isDone ? 'مراجعة الإجابات' : 'بدء الوحدة'}
                </button>
                <button class="share-unit-btn" title="مشاركة رابط الوحدة" onclick="shareUnitLink(${i})"><i class="fas fa-share-alt"></i></button>
            </div>
        </div>`;
    }
    grid.innerHTML = html;
}

window.reviewCompletedUnit = function(unitId) {
    currentUnit = unitId;
    currentMode = 'review';
    const u = unitsData[unitId];
    const allPost = JSON.parse(localStorage.getItem('postTests')) || {};
    const record = allPost[unitId];

    document.getElementById('preTestSection').style.display = 'none';
    document.getElementById('videoSection').style.display = 'none';
    document.getElementById('postTestSection').style.display = 'none';
    document.getElementById('resultSection').style.display = 'block';
    document.getElementById('nextBtn').style.display = 'none';

    const resultText = document.getElementById('resultText');
    if (!record) {
        resultText.innerHTML = `<p style="color:var(--error);">لم يتم العثور على نتائج محفوظة لهذه الوحدة.</p>`;
        document.getElementById('unitPopup').style.display = 'flex';
        return;
    }

    let html = `<div style="text-align:center; margin-bottom:15px;">
        <span class="axis-title-pill"><i class="fas fa-award"></i> مراجعة وحدة: ${u.title}</span>
        <p style="margin-top:10px; font-size:1.15em; font-weight:700; color:var(--primary-dark);">
            درجتك السابقة: ${record.score} من ${record.total}
        </p>
        <button class="main-btn" style="width:auto; margin-top:10px; background:linear-gradient(135deg,#1565c0,#1e88e5);" onclick="watchCompletedUnitVideo(${unitId})">
            <i class="fas fa-play-circle"></i> مشاهدة الفيديو التعليمي للوحدة
        </button>
    </div>`;

    u.postTest.forEach((q, idx) => {
        const userAns = record.answers[idx];
        const isCorrect = userAns === q.correct;
        html += `<div class="review-item ${isCorrect ? 'correct' : 'wrong'}">
            <div style="font-weight:700; color:var(--primary-dark); margin-bottom:6px;">${idx+1}. ${q.q}</div>
            <div style="color:${isCorrect ? '#1b5e20' : '#b71c1c'}; font-weight:600;">
                ${isCorrect ? '✅' : '❌'} إجابتك: ${q.options[userAns] !== undefined ? q.options[userAns] : 'لم تتم الإجابة'}
            </div>`;
        if (!isCorrect) {
            html += `<div style="color:#2e7d32; font-weight:700; margin-top:4px;">✔️ الإجابة الصحيحة: ${q.options[q.correct]}</div>`;
        }
        html += `</div>`;
    });

    resultText.innerHTML = html;
    document.getElementById('unitPopup').style.display = 'flex';
};

window.watchCompletedUnitVideo = function(unitId) {
    currentUnit = unitId;
    currentMode = 'video';
    const u = unitsData[unitId];
    document.getElementById('preTestSection').style.display = 'none';
    document.getElementById('postTestSection').style.display = 'none';
    document.getElementById('resultSection').style.display = 'none';
    document.getElementById('videoSection').style.display = 'block';
    document.getElementById('popupTitle').innerText = `${u.title} - متلازمة تكيس المبايض الأيضي`;
    document.getElementById('videoStatus').innerText = "🎬 يمكنك مشاهدة الفيديو التعليمي بحرية في أي وقت.";
    document.getElementById('videoStatus').style.color = "#1565c0";
    startYoutube(u.videoId, true);
};

window.openUnit = function(unitId) {
    currentUnit = unitId;
    currentMode = 'full';
    const u = unitsData[unitId];
    document.getElementById('resultSection').style.display = 'none';
    document.getElementById('videoSection').style.display = 'none';
    document.getElementById('postTestSection').style.display = 'none';
    document.getElementById('preTestSection').style.display = 'block';
    document.getElementById('preTestTitle').innerHTML = `<i class="fas fa-clipboard-check"></i> الاختبار القبلي - ${u.title}`;
    const preContent = document.getElementById('preQuizContent');
    let html = "";
    u.preTest.forEach((q, idx) => {
        html += `<div class="question-card"><div class="question-label"><span class="q-badge">${idx+1}</span>${q.q}</div><div class="options-grid">`;
        q.options.forEach((opt, oIdx) => {
            html += `<label class="option-pill"><input type="radio" name="pre_${idx}" value="${oIdx}" onchange="markPill(this)"> ${opt}</label>`;
        });
        html += `</div></div>`;
    });
    preContent.innerHTML = html;
    document.getElementById('unitPopup').style.display = 'flex';
};

window.markPill = function(inputEl) {
    inputEl.closest('.options-grid').querySelectorAll('.option-pill').forEach(l => l.classList.remove('selected'));
    inputEl.closest('label').classList.add('selected');
};

window.submitPreTest = async function() {
    const u = unitsData[currentUnit];
    let answers = [], allAnswered = true;
    u.preTest.forEach((q, idx) => {
        const sel = document.querySelector(`input[name="pre_${idx}"]:checked`);
        if (!sel) allAnswered = false; else answers.push(parseInt(sel.value));
    });
    if (!allAnswered) { alert("الرجاء الإجابة على جميع الأسئلة."); return; }
    let allPre = JSON.parse(localStorage.getItem('preTests')) || {};
    allPre[currentUnit] = answers;
    localStorage.setItem('preTests', JSON.stringify(allPre));
    await saveToFirebase({ preTests: allPre });

    document.getElementById('preTestSection').style.display = 'none';
    document.getElementById('videoSection').style.display = 'block';
    document.getElementById('popupTitle').innerText = `${u.title} - متلازمة تكيس المبايض الأيضي`;
    startYoutube(u.videoId, false);
};

function startYoutube(videoId, allowFreeWatch = false) {
    if (player) player.destroy();
    setTimeout(() => {
        player = new YT.Player('player', {
            height: '100%', width: '100%', videoId: videoId,
            playerVars: {
                autoplay: 1, rel: 0,
                controls: allowFreeWatch ? 1 : 0,
                disablekb: allowFreeWatch ? 0 : 1,
                modestbranding: 1,
                origin: window.location.origin
            },
            events: {
                'onStateChange': async (ev) => {
                    if (ev.data === YT.PlayerState.PLAYING) {
                        let videoState = JSON.parse(localStorage.getItem('videoWatched')) || {};
                        if (!videoState[currentUnit]) {
                            videoState[currentUnit] = 'watching';
                            localStorage.setItem('videoWatched', JSON.stringify(videoState));
                            await saveToFirebase({ videoWatched: videoState });
                        }
                    }
                    if (currentMode === 'full' && ev.data === YT.PlayerState.ENDED) {
                        let videoState = JSON.parse(localStorage.getItem('videoWatched')) || {};
                        videoState[currentUnit] = 'completed';
                        localStorage.setItem('videoWatched', JSON.stringify(videoState));
                        await saveToFirebase({ videoWatched: videoState });

                        document.getElementById('videoStatus').innerText = "✅ أكملت مشاهدة الفيديو! جاري فتح الاختبار البعدي...";
                        document.getElementById('videoStatus').style.color = "#2e7d32";
                        setTimeout(() => showPostTest(), 1000);
                    }
                }
            }
        });
    }, 300);
}

function showPostTest() {
    document.getElementById('videoSection').style.display = 'none';
    document.getElementById('postTestSection').style.display = 'block';
    const u = unitsData[currentUnit];
    const postContent = document.getElementById('postQuizContent');
    let html = "";
    u.postTest.forEach((q, idx) => {
        html += `<div class="question-card"><div class="question-label"><span class="q-badge">${idx+1}</span>${q.q}</div><div class="options-grid">`;
        q.options.forEach((opt, oIdx) => {
            html += `<label class="option-pill"><input type="radio" name="post_${idx}" value="${oIdx}" onchange="markPill(this)"> ${opt}</label>`;
        });
        html += `</div></div>`;
    });
    postContent.innerHTML = html;
}

window.submitPostTest = async function() {
    const u = unitsData[currentUnit];
    let postAnswers = [], score = 0, mistakes = [], allAnswered = true;
    u.postTest.forEach((q, idx) => {
        const sel = document.querySelector(`input[name="post_${idx}"]:checked`);
        if (!sel) allAnswered = false;
        else {
            const v = parseInt(sel.value);
            postAnswers.push(v);
            if (v === q.correct) score++;
            else mistakes.push(`السؤال ${idx+1}: الإجابة الصحيحة هي "${q.options[q.correct]}"`);
        }
    });
    if (!allAnswered) { alert("الرجاء الإجابة على جميع الأسئلة."); return; }

    let allPost = JSON.parse(localStorage.getItem('postTests')) || {};
    allPost[currentUnit] = { answers: postAnswers, score, total: u.postTest.length };
    localStorage.setItem('postTests', JSON.stringify(allPost));

    let completed = JSON.parse(localStorage.getItem('pmos_completed')) || [];
    if (!completed.includes(currentUnit)) { completed.push(currentUnit); localStorage.setItem('pmos_completed', JSON.stringify(completed)); }
    await saveToFirebase({ postTests: allPost, pmos_completed: completed });

    document.getElementById('postTestSection').style.display = 'none';
    document.getElementById('resultSection').style.display = 'block';
    let msg = `<h4 style="color:var(--primary);">أحسنت! أكملت الوحدة.</h4><p style="margin:10px 0; font-size:1.15em;">النتيجة: <strong>${score} من ${u.postTest.length}</strong></p>`;
    if (mistakes.length) msg += `<div style="background:#fff3cd; padding:12px; border-radius:10px; color:#856404; text-align:right; font-size:0.92em;"><strong>ملاحظات:</strong><br>${mistakes.join('<br>')}</div>`;
    msg += `<div style="margin-top:12px;">
        <button class="main-btn" style="width:auto; background:linear-gradient(135deg,#1565c0,#1e88e5);" onclick="watchCompletedUnitVideo(${currentUnit})">
            <i class="fas fa-play-circle"></i> مشاهدة الفيديو مرة أخرى
        </button>
    </div>`;
    document.getElementById('resultText').innerHTML = msg;

    renderUnits();
    updateProgress();

    const nextBtn = document.getElementById('nextBtn');
    if (currentUnit < 6) {
        nextBtn.style.display = 'inline-flex';
        nextBtn.innerText = "الانتقال للوحدة التالية";
    } else {
        nextBtn.style.display = 'none';
        document.getElementById('resultText').innerHTML += `
            <p style="margin-top:15px; font-weight:700; color:var(--success);">🎓 أكملت جميع الوحدات الستة بنجاح!</p>
            <button class="main-btn" style="margin-top:12px;" onclick="window.location.href='certificates.html'">استلام الشهادة الآن</button>`;
    }
};

window.nextUnit = function() {
    closePopup();
    if (currentUnit < 6) setTimeout(() => openUnit(currentUnit + 1), 400);
};

window.closePopup = function() {
    document.getElementById('unitPopup').style.display = 'none';
    if (player) player.stopVideo();
};

function updateProgress() {
    let completed = JSON.parse(localStorage.getItem('pmos_completed')) || [];
    const pct = Math.round((completed.length / 6) * 100);
    document.getElementById('progressText').innerText = pct + "%";
    document.getElementById('progressFill').style.width = pct + "%";
    document.getElementById('progressStatus').innerText = `أكملت ${completed.length} من 6 وحدات`;
}

// ==========================================
// 8. التشغيل عند فتح الصفحة
// ==========================================
window.onload = function() {
    const surveyContainer = document.getElementById('surveyContainer');
    const unitsGrid = document.getElementById('unitsGrid');
    const guideSection = document.getElementById('unitsGuideSection');
    const preNotice = document.getElementById('preSurveyNotice');

    if (!surveyContainer) return;

    if (localStorage.getItem('surveyDone') === 'true') {
        surveyContainer.style.display = 'none';
        if (preNotice) preNotice.style.display = 'none';
        if (guideSection) guideSection.style.display = 'block';
        unitsGrid.style.display = 'grid';
        renderUnits();
        updateProgress();
    } else {
        surveyContainer.style.display = 'block';
        if (preNotice) preNotice.style.display = 'block';
        if (guideSection) guideSection.style.display = 'none';
        unitsGrid.style.display = 'none';
        renderSurveyAxis();
    }
};
