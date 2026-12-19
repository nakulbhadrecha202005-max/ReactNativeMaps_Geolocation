
import React, { useEffect, useState } from "react";
import { View, ActivityIndicator, StyleSheet } from "react-native";
import { onAuthStateChanged } from "firebase/auth";
import { useRouter } from "expo-router";
import { auth } from "../context/firebase";

const AuthGuard = ({ children }) => {
    const router = useRouter();

    const [checking, setChecking] = useState(true);
    const [isAuthenticated, setIsAuthenticated] = useState(false);

    useEffect(() => {
        const unsubscribe = onAuthStateChanged(auth, (user) => {
            if (user) {
                setIsAuthenticated(true);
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
