import * as Location from "expo-location";
import { showMessage } from "react-native-flash-message";

export const locationPermission = () => new Promise(async (resolve, reject) => {
    try {
        const permission =
            await Location.requestForegroundPermissionsAsync();

        if (permission.status === "granted") {
            resolve("Location permission granted");
        } else {
            reject("Location permission not granted");
        }
    } catch (error) {
        reject(error);
    }
});

const showError = (message) => {
    showMessage({
        type: "danger",
        icon: "danger",
        message,
    });
};

const showSuccess = (message) => {
    showMessage({
        type: "success",
        icon: "success",
        message,
    });
};

export { showError, showSuccess };

