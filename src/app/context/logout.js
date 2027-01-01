import { auth } from "./firebase";
import { signOut } from "firebase/auth";
import { unregisterPushTokenFromBackend } from "./notifications";
export const logoutUser = async () => {
    try {
        if (auth.currentUser) {
            await unregisterPushTokenFromBackend(auth.currentUser);
        }
        await signOut(auth);
        return true;
    } catch (error) {
        console.log("Logout error:", error.message);
        return false;
    }
};

