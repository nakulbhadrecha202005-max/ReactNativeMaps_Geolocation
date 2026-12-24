
import { useRouter } from "expo-router";
import { onAuthStateChanged } from "firebase/auth";
import { useEffect, useState } from "react";
import { ActivityIndicator, StyleSheet, View } from "react-native";
import { auth } from "../context/firebase";

const AuthGuard = ({ children }) => {
    const router = useRouter();

    const [checking, setChecking] = useState(true);
    const [isAuthenticated, setIsAuthenticated] = useState(false);

    useEffect(() => {
        const unsubscribe = onAuthStateChanged(auth, (user) => {
            if (user) {
                setIsAuthenticated(true);
                console.log(user);
            } else {
                setIsAuthenticated(false);
                router.replace("/Container/Login");
            }

            setChecking(false);
        });

        return unsubscribe;
    }, []);

    if (checking || !isAuthenticated) {
        return (
            <View style={styles.loader}>
                <ActivityIndicator size="large" color="#76ABAE" />
            </View>
        );
    }

    return children;
};

const styles = StyleSheet.create({
    loader: {
        flex: 1,
        justifyContent: "center",
        alignItems: "center",
        backgroundColor: "#EFE8DD",
    },
});

export default AuthGuard;
