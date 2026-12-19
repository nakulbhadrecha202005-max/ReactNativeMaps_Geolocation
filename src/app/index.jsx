import { onAuthStateChanged } from "firebase/auth";
import { useEffect, useState } from "react";
import { StyleSheet, Text, View } from "react-native";
import { auth } from "./context/firebase";

export default function Home() {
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

  return (
    <View style={styles.container}>
      <Text style={styles.heading}>
        {authLoading ? (
          <Text>Loading...</Text>
        ) : (
          <Text>Welcome, {userName || "Guest"}</Text>
        )}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
    padding: 20,
  },
  heading: {
    fontSize: 25,
    fontWeight: "bold",
  },
});