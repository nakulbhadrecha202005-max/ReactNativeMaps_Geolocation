
import { useCallback, useRef } from "react";
import { Platform, Alert } from "react-native";
import * as Notifications from "expo-notifications";

// Set notification handler once
if (Platform.OS !== "web") {
    Notifications.setNotificationHandler({
        handleNotification: async () => ({
            shouldShowAlert: true,
            shouldPlaySound: true,
            shouldSetBadge: false,
        }),
    });
}

export const useNotifications = () => {
    const notificationShown = useRef(false);
    const requestNotificationPermission = useCallback(async () => {
        try {
            // Web permission
            if (Platform.OS === "web") {
                if (!("Notification" in window)) {
                    alert("Browser notifications are not supported.");
                    return false;
                }

                let permission = Notification.permission;

                if (permission === "default") {
                    permission = await Notification.requestPermission();
                }

                if (permission === "granted") {
                    alert("Notifications enabled successfully!");
                    return true;
                }

                alert("Notification permission denied.");
                return false;
            }

            // Android / iOS permission
            const { status } =
                await Notifications.requestPermissionsAsync();

            if (status === "granted") {
                Alert.alert("Success", "Notifications enabled successfully!");
                return true;
            }

            Alert.alert(
                "Permission Denied",
                "Please enable notifications in settings."
            );

            return false;

        } catch (error) {
            console.log("Notification permission error:", error);
            return false;
        }
    }, []);

    const showTrackingNotification = async () => {
        if (notificationShown.current) return;

        notificationShown.current = true;

        try {
            if (Platform.OS === "web") {
                if (
                    "Notification" in window &&
                    Notification.permission === "granted"
                ) {
                    new Notification("Live Tracking Started", {
                        body: "Your live location is now ON. Your location history is being saved.",
                        icon: "/favicon.ico",
                    });
                }

                return;
            }

            const { status } =
                await Notifications.getPermissionsAsync();

            if (status === "granted") {
                await Notifications.scheduleNotificationAsync({
                    content: {
                        title: "Live Tracking Started",
                        body: "Your live location is now ON. Your location history is being saved.",
                        sound: "default",
                    },
                    trigger: null,
                });
            }
        } catch (err) {
            console.log("Tracking notification error:", err);
        }
    };
    return {
        requestNotificationPermission, showTrackingNotification
    };
};
