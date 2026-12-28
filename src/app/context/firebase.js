import AsyncStorage from "@react-native-async-storage/async-storage";
import { getApp, getApps, initializeApp } from "firebase/app";
import * as firebaseAuth from "firebase/auth";
import { getFirestore } from "firebase/firestore";
import { Platform } from "react-native";

const {
    getAuth,
    initializeAuth,
    getReactNativePersistence,
} = firebaseAuth;

const firebaseConfig = {
    apiKey: "AIzaSyCfKNc0fG5UM6I7D4vLa7UDm8raN80V9yo",
    authDomain: "neverforgot-23e55.firebaseapp.com",
    databaseURL: "",
    projectId: "neverforgot-23e55",
    storageBucket: "neverforgot-23e55.firebasestorage.app",
    messagingSenderId: "273916278125",
    appId: "1:273916278125:web:5b6fb5e493883e95169664",
    measurementId: "G-9ZT93ZXH2L",
};

const app = getApps().length
    ? getApp()
    : initializeApp(firebaseConfig);

let auth;

if (Platform.OS === "web") {
    auth = getAuth(app);
} else {
    try {
        auth = initializeAuth(app, {
            persistence: getReactNativePersistence(AsyncStorage),
        });
    } catch (error) {
        auth = getAuth(app);
    }
}

const db = getFirestore(app);

export { app, auth, db };
