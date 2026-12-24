// firebase-config.js
import { initializeApp } from "https://www.gstatic.com/firebasejs/10.8.0/firebase-app.js";
import { 
    getFirestore, 
    collection, 
    addDoc, 
    doc, 
    getDoc, 
    setDoc 
} from "https://www.gstatic.com/firebasejs/10.8.0/firebase-firestore.js";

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

// دالة توليد البريد الوهمي من الاسم الثلاثي
export function generateFakeEmail(fullName) {
    const cleanName = fullName.trim().replace(/\s+/g, '_').toLowerCase();
    return cleanName + "@nurseed.com";
}

// جلب بيانات مستخدم
export async function getUserFromFirebase(fakeEmail) {
    try {
        const safeEmail = fakeEmail.replace(/\./g, '_').replace(/@/g, '_at_');
        const docRef = doc(db, "nurseed_accounts", safeEmail);
        const docSnap = await getDoc(docRef);
        return docSnap.exists() ? docSnap.data() : null;
    } catch (e) {
        console.error("خطأ في جلب البيانات:", e);
        return null;
    }
}

// حفظ أو تحديث بيانات مستخدم
export async function saveUserToFirebase(userData) {
    try {
        const safeEmail = userData.email.replace(/\./g, '_').replace(/@/g, '_at_');
        const docRef = doc(db, "nurseed_accounts", safeEmail);
        await setDoc(docRef, userData, { merge: true });
        console.log("✅ تم حفظ/تحديث بيانات المستخدم في Firebase:", userData.email);
    } catch (error) {
        console.error("❌ خطأ في حفظ بيانات المستخدم:", error);
    }
}

// تسجيل الأحداث (استبيانات، اختبارات) في سجل منفصل
export async function saveToFirebase(data) {
    try {
        await addDoc(collection(db, "nurseed_data"), data);
        console.log("✅ تم الحفظ في سجل الأحداث بنجاح:", data.action);
    } catch (e) {
        console.error("❌ خطأ في الحفظ في سجل الأحداث: ", e);
    }
}
