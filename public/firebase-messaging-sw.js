/* eslint-disable no-undef */
importScripts("https://www.gstatic.com/firebasejs/12.17.1/firebase-app-compat.js");
importScripts("https://www.gstatic.com/firebasejs/12.17.1/firebase-messaging-compat.js");

firebase.initializeApp({
    apiKey: "AIzaSyCfKNc0fG5UM6I7D4vLa7UDm8raN80V9yo",
    authDomain: "neverforgot-23e55.firebaseapp.com",
    projectId: "neverforgot-23e55",
    storageBucket: "neverforgot-23e55.firebasestorage.app",
    messagingSenderId: "273916278125",
    appId: "1:273916278125:web:5b6fb5e493883e95169664",
    measurementId: "G-9ZT93ZXH2L",
});

const messaging = firebase.messaging();

messaging.onBackgroundMessage((payload) => {
    const title = payload?.notification?.title || "Geomap";
    const options = {
        body: payload?.notification?.body || "",
        icon: "/favicon.ico",
        data: payload?.data || {},
    };

    self.registration.showNotification(title, options);
});
