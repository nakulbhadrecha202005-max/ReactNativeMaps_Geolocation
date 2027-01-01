import AsyncStorage from "@react-native-async-storage/async-storage";
import * as Device from "expo-device";
import * as Notifications from "expo-notifications";
import { Platform } from "react-native";
import { showMessage } from "react-native-flash-message";
import { app } from "./firebase";

const DEFAULT_CHANNEL_ID = "geomap_default";
const STORED_TOKEN_KEY = "geomap_fcm_token";

// Configure how notifications behave when the app is in the foreground (native)
if (Platform.OS !== "web") {
    Notifications.setNotificationHandler({
        handleNotification: async () => ({
            shouldShowBanner: true,
            shouldShowList: true,
            shouldPlaySound: true,
            shouldSetBadge: false,
        }),
    });
}

function getBackendUrl() {
    if (process.env.EXPO_PUBLIC_NOTIFICATION_API_URL) {
        return process.env.EXPO_PUBLIC_NOTIFICATION_API_URL.replace(/\/$/, "");
    }
    if (Platform.OS === "android") {
        // Android emulator localhost alias; set EXPO_PUBLIC_NOTIFICATION_API_URL for physical devices
        return "http://10.0.2.2:5000";
    }
    return "http://localhost:5000";
}

async function ensureAndroidChannel() {
    if (Platform.OS !== "android") return;

    await Notifications.setNotificationChannelAsync(DEFAULT_CHANNEL_ID, {
        name: "Geomap Notifications",
        importance: Notifications.AndroidImportance.MAX,
        vibrationPattern: [0, 250, 250, 250],
        lightColor: "#FF5722",
        sound: "default",
    });
}

async function getNativeFcmToken() {
    if (!Device.isDevice) {
        throw new Error("Push notifications require a physical Android/iOS device (not an emulator or simulator).");
    }

    await ensureAndroidChannel();

    const { status: existingStatus } = await Notifications.getPermissionsAsync();
    let finalStatus = existingStatus;

    if (existingStatus !== "granted") {
        const { status } = await Notifications.requestPermissionsAsync();
        finalStatus = status;
    }

    if (finalStatus !== "granted") {
        throw new Error(`Notification permission was ${finalStatus}. Please allow notifications in device settings.`);
    }

    // Returns the native FCM device token on Android (no Expo Push Service required)
    const tokenResult = await Notifications.getDevicePushTokenAsync();
    if (!tokenResult?.data || typeof tokenResult.data !== "string") {
        throw new Error("Android returned an empty native FCM device token.");
    }

    return tokenResult.data;
}

async function getWebFcmToken() {
    if (typeof window === "undefined" || !("Notification" in window)) {
        throw new Error("This browser does not support web notifications.");
    }

    const vapidKey = (
        process.env.EXPO_PUBLIC_FIREBASE_VAPID_KEY ||
        "BFsd6lrLAtebowHfT6TAdD4Rb-EN-7JjnZQc0_ctFvdkOHGTF-E7RN1BpKHiGj7TFMCLhqeQrUuAi0Yfwf_gDwI"
    ).trim();
    if (!vapidKey) {
        throw new Error("Missing EXPO_PUBLIC_FIREBASE_VAPID_KEY for Firebase Web Push.");
    }

    const permission = await window.Notification.requestPermission();
    if (permission !== "granted") {
        throw new Error(`Browser notification permission was ${permission}. Please allow notifications for this site.`);
    }

    const { getMessaging, getToken, isSupported } = await import(
        "firebase/messaging"
    );
    const supported = await isSupported();
    if (!supported) {
        throw new Error("Firebase Web Messaging is not supported in this browser or context (requires HTTPS or localhost).");
    }

    if (!("serviceWorker" in navigator)) {
        throw new Error("Service workers are not supported in this browser.");
    }

    await navigator.serviceWorker.register("/firebase-messaging-sw.js");
    const serviceWorkerRegistration = await navigator.serviceWorker.ready;

    const messaging = getMessaging(app);
    const token = await getToken(messaging, {
        vapidKey,
        serviceWorkerRegistration,
    });

    if (!token) {
        throw new Error("Firebase Messaging returned an empty web push token.");
    }

    return token;
}

export async function getDeviceFcmToken() {
    if (Platform.OS === "web") {
        return await getWebFcmToken();
    }
    return await getNativeFcmToken();
}

export async function registerPushTokenWithBackend(user) {
    if (!user?.uid) {
        throw new Error("Please sign in before enabling notifications.");
    }

    const token = await getDeviceFcmToken();
    const apiUrl = getBackendUrl();

    let response;
    try {
        response = await fetch(`${apiUrl}/register-token`, {
            method: "POST",
            headers: {
                "Content-Type": "application/json",
            },
            body: JSON.stringify({
                userId: user.uid,
                token,
                platform: Platform.OS,
            }),
        });
    } catch (networkError) {
        throw new Error(
            `Cannot reach backend at ${apiUrl}: ${networkError?.message || "Network request failed"}`
        );
    }

    if (!response.ok) {
        const errData = await response.json().catch(() => ({}));
        throw new Error(
            `Backend /register-token failed (${response.status}): ${errData?.message || response.statusText || "Unknown error"}`
        );
    }

    await AsyncStorage.setItem(STORED_TOKEN_KEY, token);
    return token;
}

export async function unregisterPushTokenFromBackend(user) {
    if (!user?.uid) return;

    try {
        const token = await AsyncStorage.getItem(STORED_TOKEN_KEY);
        if (!token) return;

        const apiUrl = getBackendUrl();

        await fetch(`${apiUrl}/unregister-token`, {
            method: "POST",
            headers: {
                "Content-Type": "application/json",
            },
            body: JSON.stringify({
                userId: user.uid,
                token,
            }),
        });

        await AsyncStorage.removeItem(STORED_TOKEN_KEY);
    } catch (error) {
        console.log(
            "Failed to unregister FCM token:",
            error?.message || error
        );
    }
}

export function subscribeToNotificationEvents({ onForegroundMessage, onNotificationTap } = {}) {
    if (Platform.OS === "web") {
        let unsubscribe = null;
        let cancelled = false;

        (async () => {
            try {
                const { getMessaging, onMessage, isSupported } = await import(
                    "firebase/messaging"
                );
                const supported = await isSupported();
                if (!supported || cancelled) return;

                const messaging = getMessaging(app);
                unsubscribe = onMessage(messaging, (payload) => {
                    const title = payload?.notification?.title || "Geomap";
                    const body = payload?.notification?.body || "";

                    showMessage({
                        message: title,
                        description: body,
                        type: "info",
                        duration: 4000,
                    });

                    onForegroundMessage?.(payload);
                });
            } catch (error) {
                console.log("Web message listener setup error:", error?.message || error);
            }
        })();

        return () => {
            cancelled = true;
            if (typeof unsubscribe === "function") unsubscribe();
        };
    }

    const receivedSub = Notifications.addNotificationReceivedListener(
        (notification) => {
            onForegroundMessage?.(notification);
        }
    );

    const responseSub = Notifications.addNotificationResponseReceivedListener(
        (response) => {
            onNotificationTap?.(response);
        }
    );

    return () => {
        receivedSub.remove();
        responseSub.remove();
    };
}
