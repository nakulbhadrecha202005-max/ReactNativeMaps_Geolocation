
import { initializeApp } from "firebase/app";
import {
    // getReactNativePersistence,
    initializeAuth
} from "firebase/auth";
import { getFirestore } from "firebase/firestore";

const firebaseConfig = {
    apiKey: "AIzaSyCfKNc0fG5UM6I7D4vLa7UDm8raN80V9yo",
    authDomain: "neverforgot-23e55.firebaseapp.com",
    databaseURL: "",
    projectId: "neverforgot-23e55",
    storageBucket: "neverforgot-23e55.firebasestorage.app",
    messagingSenderId: "273916278125",
    appId: "1:273916278125:web:5b6fb5e493883e95169664",
    measurementId: "G-9ZT93ZXH2L"
};

const app = initializeApp(firebaseConfig);

// export const auth = initializeAuth(app, {
//     persistence: getReactNativePersistence(AsyncStorage)
// });
export const auth = initializeAuth(app)

export const db = getFirestore(app);
