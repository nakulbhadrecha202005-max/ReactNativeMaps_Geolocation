
import { onAuthStateChanged } from "firebase/auth";
import { useEffect, useState } from "react";
import { auth } from "./firebase";

const Auth_Username = () => {
    const [userName, setUserName] = useState("");
    const [authLoading, setAuthLoading] = useState(true);

    useEffect(() => {
        const unsubscribe = onAuthStateChanged(auth, (user) => {

            if (user) {
                setUserName(user.displayName || user.email || "User");
            } else {
                setUserName("");
            }

            setAuthLoading(false);
        });

        return () => unsubscribe();
    }, []);

    return {
        userName,
        authLoading
    };
};

export default Auth_Username;
