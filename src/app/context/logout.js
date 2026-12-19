import { auth } from "./firebase";
import { signOut } from "firebase/auth";
export const logoutUser = async () => {
    try {
        await signOut(auth);
        return true;
    } catch (error) {
        console.log("Logout error:", error.message);
        return false;
    }
};

