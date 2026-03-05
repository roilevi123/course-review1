import { initializeApp } from "firebase/app";
import { getFirestore } from "firebase/firestore";

const firebaseConfig = {
  apiKey: "AIzaSyBqfd1vYyyGAhfDPeHMjj1u1vEsdYldhA8",
  authDomain: "course-review-8356d.firebaseapp.com",
  projectId: "course-review-8356d",
  storageBucket: "course-review-8356d.firebasestorage.app",
  messagingSenderId: "178304944563",
  appId: "1:178304944563:web:f5421edba7898286f8a3c6"
};

const fbApp = initializeApp(firebaseConfig);
export const db = getFirestore(fbApp);
