import { initializeApp } from "firebase/app";
import { getAuth } from "firebase/auth";
import { getFirestore } from "firebase/firestore";
import { getStorage } from "firebase/storage"; // 👈 ADD THIS

const firebaseConfig = {
  apiKey: "AIzaSyD7oj23dO7TrSuKsRcE_lZVMK8vSqcSDZU",
  authDomain: "school-dm-system.firebaseapp.com",
  projectId: "school-dm-system",
  storageBucket: "school-dm-system.firebasestorage.app",
  messagingSenderId: "998981974435",
  appId: "1:998981974435:web:3182c22c5920791f63c216",
};

const app = initializeApp(firebaseConfig);

export const auth = getAuth(app);
export const db = getFirestore(app);
export const storage = getStorage(app); // 👈 ADD THIS