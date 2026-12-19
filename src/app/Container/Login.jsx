
import { useRouter } from "expo-router";
import { useEffect, useState } from "react";
import {
    ActivityIndicator,
    KeyboardAvoidingView,
    Platform,
    ScrollView,
    StyleSheet,
    Text,
    TextInput,
    TouchableOpacity,
    useWindowDimensions,
    View,
} from "react-native";

import { FontAwesome, Ionicons } from "@expo/vector-icons";

import {
    GoogleAuthProvider,
    sendPasswordResetEmail,
    signInWithCredential,
    signInWithEmailAndPassword,
} from "firebase/auth";

import { auth } from "../context/firebase";

import * as Google from "expo-auth-session/providers/google";
import * as WebBrowser from "expo-web-browser";

WebBrowser.maybeCompleteAuthSession();

// GeoMap design palette
const COLORS = {
    teal: "#315C5B",
    ivory: "#F3EEE5",
    terracotta: "#C58B68",
    charcoal: "#303B3A",
    white: "#FFFFFF",
    muted: "#777E79",
    border: "#E5DED3",
    input: "#FAF9F6",
    paleTeal: "#E8EFEC",
    paleCoral: "#F5E8E1",
};

export default function Login() {
    const router = useRouter();
    const { width } = useWindowDimensions();

    // Keep the first server and browser render identical.
    const [mounted, setMounted] = useState(false);

    useEffect(() => {
        setMounted(true);
    }, []);

    const isMobile = !mounted || width < 600;

    const [email, setEmail] = useState("");
    const [password, setPassword] = useState("");
    const [showPassword, setShowPassword] = useState(false);

    const [loading, setLoading] = useState(false);
    const [googleLoading, setGoogleLoading] = useState(false);

    const [errors, setErrors] = useState({});
    const [message, setMessage] = useState(null);

    // Google Sign In
    const [request, response, promptAsync] =
        Google.useIdTokenAuthRequest({
            webClientId: "YOUR_WEB_CLIENT_ID",
            androidClientId: "YOUR_ANDROID_CLIENT_ID",
            iosClientId: "YOUR_IOS_CLIENT_ID",
        });

    const showMessage = (type, text) => {
        setMessage({ type, text });
    };

    // Frontend validation
    const validateForm = () => {
        const newErrors = {};

        if (!email.trim()) {
            newErrors.email = "Email address is required";
        } else if (
            !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())
        ) {
            newErrors.email = "Please enter a valid email address";
        }

        if (!password) {
            newErrors.password = "Password is required";
        } else if (password.length < 8) {
            newErrors.password = "Password must contain at least 8 characters";
        }

        setErrors(newErrors);

        return Object.keys(newErrors).length === 0;
    };

    // Firebase email login
    const loginUser = async () => {
        if (loading || googleLoading) return;

        setMessage(null);

        if (!validateForm()) return;

        try {
            setLoading(true);

            const userCredential = await signInWithEmailAndPassword(
                auth,
                email.trim(),
                password
            );

            showMessage(
                "success",
                `Welcome ${userCredential.user.email}`
            );

            console.log("Firebase User:", userCredential.user.uid);

            router.replace("/");
        } catch (error) {
            let errorText = "Unable to login. Please try again.";

            if (
                error.code === "auth/invalid-credential" ||
                error.code === "auth/wrong-password"
            ) {
                errorText = "Invalid email or password.";
            } else if (error.code === "auth/user-not-found") {
                errorText = "No account found with this email.";
            } else if (error.code === "auth/too-many-requests") {
                errorText = "Too many attempts. Try again later.";
            } else if (error.code === "auth/network-request-failed") {
                errorText = "Network error. Check your internet connection.";
            }

            showMessage("error", errorText);
            console.log(error.code);
        } finally {
            setLoading(false);
        }
    };

    // Google login
    const googleLogin = async () => {
        if (!request || loading || googleLoading) return;

        setMessage(null);

        try {
            setGoogleLoading(true);
            await promptAsync();
        } catch (error) {
            showMessage("error", "Google sign-in failed.");
            setGoogleLoading(false);
        }
    };

    // Handle Google response
    useEffect(() => {
        const handleGoogleResponse = async () => {
            if (response?.type === "success") {
                try {
                    const { id_token } = response.params;

                    if (!id_token) {
                        throw new Error("Google ID token not received");
                    }

                    const credential =
                        GoogleAuthProvider.credential(id_token);

                    const result = await signInWithCredential(
                        auth,
                        credential
                    );

                    showMessage(
                        "success",
                        `Welcome ${result.user.email}`
                    );

                    console.log("Google User:", result.user.uid);

                    router.replace("/");
                } catch (error) {
                    showMessage(
                        "error",
                        "Google authentication failed."
                    );

                    console.log(error);
                } finally {
                    setGoogleLoading(false);
                }
            }

            if (response?.type === "error") {
                showMessage(
                    "error",
                    "Google sign-in was unsuccessful."
                );
                setGoogleLoading(false);
            }

            if (response?.type === "cancel") {
                showMessage("warning", "Google sign-in cancelled.");
                setGoogleLoading(false);
            }
        };

        handleGoogleResponse();
    }, [response]);

    // Forgot password
    const forgotPassword = async () => {
        setMessage(null);

        if (!email.trim()) {
            setErrors({ email: "Enter your email address first" });
            return;
        }

        if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
            setErrors({ email: "Enter a valid email address" });
            return;
        }

        try {
            await sendPasswordResetEmail(auth, email.trim());

            showMessage(
                "success",
                "Password reset email sent successfully."
            );
        } catch (error) {
            showMessage(
                "error",
                "Unable to send password reset email."
            );

            console.log(error.code);
        }
    };

    // Responsive values are applied only after the first render.
    const responsive = {
        pagePadding: isMobile ? 16 : 32,
        cardPadding: isMobile ? 22 : 36,
        heading: isMobile ? 27 : 34,
        subtitle: isMobile ? 13 : 14,
        inputHeight: isMobile ? 48 : 52,
        buttonHeight: isMobile ? 49 : 53,
        cardRadius: isMobile ? 18 : 22,
    };

    return (
        <KeyboardAvoidingView
            style={styles.main}
            behavior={Platform.OS === "ios" ? "padding" : undefined}
        >
            <ScrollView
                contentContainerStyle={[
                    styles.scroll,
                    { padding: responsive.pagePadding },
                ]}
                keyboardShouldPersistTaps="handled"
                showsVerticalScrollIndicator={false}
            >
                <View
                    style={[
                        styles.container,
                        {
                            maxWidth: isMobile ? 440 : 460,
                            padding: responsive.cardPadding,
                            borderRadius: responsive.cardRadius,
                        },
                    ]}
                >
                    {/* Brand */}
                    <View style={styles.brandSection}>
                        <View style={styles.logoBox}>
                            <Ionicons
                                name="navigate-outline"
                                size={25}
                                color={COLORS.white}
                            />
                        </View>

                        <Text style={styles.brand}>GeoMap</Text>
                        <Text style={styles.brandCaption}>
                            YOUR FAMILY, CONNECTED
                        </Text>
                    </View>

                    {/* Heading */}
                    <View style={styles.headingSection}>
                        <Text
                            style={[
                                styles.heading,
                                { fontSize: responsive.heading },
                            ]}
                        >
                            Welcome back.
                        </Text>

                        <Text
                            style={[
                                styles.subtitle,
                                { fontSize: responsive.subtitle },
                            ]}
                        >
                            Sign in to stay connected with your family.
                        </Text>
                    </View>

                    {/* Message */}
                    {message && (
                        <View
                            style={[
                                styles.message,
                                message.type === "success"
                                    ? styles.success
                                    : message.type === "error"
                                        ? styles.error
                                        : styles.warning,
                            ]}
                        >
                            <Ionicons
                                name={
                                    message.type === "success"
                                        ? "checkmark-circle-outline"
                                        : message.type === "error"
                                            ? "alert-circle-outline"
                                            : "information-circle-outline"
                                }
                                size={19}
                                color={COLORS.charcoal}
                            />

                            <Text style={styles.messageText}>
                                {message.text}
                            </Text>

                            <TouchableOpacity
                                onPress={() => setMessage(null)}
                                accessibilityLabel="Dismiss message"
                            >
                                <Ionicons
                                    name="close"
                                    size={18}
                                    color={COLORS.charcoal}
                                />
                            </TouchableOpacity>
                        </View>
                    )}

                    {/* Email */}
                    <Text style={styles.label}>EMAIL ADDRESS</Text>

                    <View
                        style={[
                            styles.inputBox,
                            { height: responsive.inputHeight },
                            errors.email && styles.inputError,
                        ]}
                    >
                        <Ionicons
                            name="mail-outline"
                            size={19}
                            color={COLORS.muted}
                        />

                        <TextInput
                            style={styles.input}
                            placeholder="Enter your email"
                            placeholderTextColor="#A4A7A2"
                            value={email}
                            onChangeText={(value) => {
                                setEmail(value);
                                setErrors((prev) => ({
                                    ...prev,
                                    email: "",
                                }));
                            }}
                            keyboardType="email-address"
                            autoCapitalize="none"
                            autoCorrect={false}
                            autoComplete="email"
                        />
                    </View>

                    {errors.email ? (
                        <Text style={styles.errorText}>
                            {errors.email}
                        </Text>
                    ) : null}

                    {/* Password */}
                    <Text style={styles.label}>PASSWORD</Text>

                    <View
                        style={[
                            styles.inputBox,
                            { height: responsive.inputHeight },
                            errors.password && styles.inputError,
                        ]}
                    >
                        <Ionicons
                            name="lock-closed-outline"
                            size={19}
                            color={COLORS.muted}
                        />

                        <TextInput
                            style={styles.input}
                            placeholder="Enter your password"
                            placeholderTextColor="#A4A7A2"
                            value={password}
                            onChangeText={(value) => {
                                setPassword(value);
                                setErrors((prev) => ({
                                    ...prev,
                                    password: "",
                                }));
                            }}
                            secureTextEntry={!showPassword}
                            autoCapitalize="none"
                            autoComplete="current-password"
                        />

                        <TouchableOpacity
                            onPress={() =>
                                setShowPassword((previous) => !previous)
                            }
                            accessibilityLabel={
                                showPassword
                                    ? "Hide password"
                                    : "Show password"
                            }
                        >
                            <Ionicons
                                name={
                                    showPassword
                                        ? "eye-off-outline"
                                        : "eye-outline"
                                }
                                size={20}
                                color={COLORS.muted}
                            />
                        </TouchableOpacity>
                    </View>

                    {errors.password ? (
                        <Text style={styles.errorText}>
                            {errors.password}
                        </Text>
                    ) : null}

                    {/* Forgot password */}
                    <TouchableOpacity
                        style={styles.forgot}
                        onPress={forgotPassword}
                    >
                        <Text style={styles.forgotText}>
                            Forgot password?
                        </Text>
                    </TouchableOpacity>

                    {/* Sign in */}
                    <TouchableOpacity
                        style={[
                            styles.loginButton,
                            { height: responsive.buttonHeight },
                            (loading || googleLoading) && styles.disabled,
                        ]}
                        onPress={loginUser}
                        disabled={loading || googleLoading}
                        activeOpacity={0.85}
                    >
                        {loading ? (
                            <ActivityIndicator color={COLORS.white} />
                        ) : (
                            <>
                                <Text style={styles.loginText}>
                                    Sign in
                                </Text>

                                <Ionicons
                                    name="arrow-forward"
                                    size={19}
                                    color={COLORS.white}
                                />
                            </>
                        )}
                    </TouchableOpacity>

                    {/* Divider */}
                    <View style={styles.divider}>
                        <View style={styles.line} />
                        <Text style={styles.or}>OR CONTINUE WITH</Text>
                        <View style={styles.line} />
                    </View>

                    {/* Google */}
                    <TouchableOpacity
                        style={[
                            styles.googleButton,
                            { height: responsive.buttonHeight },
                            (!request || loading || googleLoading) &&
                            styles.disabled,
                        ]}
                        onPress={googleLogin}
                        disabled={!request || loading || googleLoading}
                        activeOpacity={0.8}
                    >
                        {googleLoading ? (
                            <ActivityIndicator color={COLORS.teal} />
                        ) : (
                            <>
                                <FontAwesome
                                    name="google"
                                    size={18}
                                    color="#4285F4"
                                />

                                <Text style={styles.googleText}>
                                    Continue with Google
                                </Text>
                            </>
                        )}
                    </TouchableOpacity>

                    {/* Signup */}
                    <View style={styles.signup}>
                        <Text style={styles.signupText}>
                            New to GeoMap?
                        </Text>

                        <TouchableOpacity
                            onPress={() =>
                                router.push("/Container/Signup")
                            }
                        >
                            <Text style={styles.signupLink}>
                                Create an account
                            </Text>
                        </TouchableOpacity>
                    </View>

                    {/* Footer */}
                    <View style={styles.footer}>
                        <Ionicons
                            name="shield-checkmark-outline"
                            size={14}
                            color={COLORS.muted}
                        />

                        <Text style={styles.footerText}>
                            Your family's privacy matters.
                        </Text>
                    </View>
                </View>
            </ScrollView>
        </KeyboardAvoidingView>
    );
}

const styles = StyleSheet.create({
    main: {
        flex: 1,
        backgroundColor: COLORS.ivory,
    },

    scroll: {
        flexGrow: 1,
        justifyContent: "center",
        alignItems: "center",
    },

    container: {
        width: "100%",
        alignSelf: "center",
        backgroundColor: COLORS.white,
        borderWidth: 1,
        borderColor: "#EAE4DA",

        shadowColor: COLORS.charcoal,
        shadowOpacity: 0.06,
        shadowRadius: 20,
        shadowOffset: { width: 0, height: 7 },
        elevation: 3,
    },

    brandSection: {
        alignItems: "center",
        marginBottom: 27,
    },

    logoBox: {
        width: 43,
        height: 43,
        borderRadius: 14,
        backgroundColor: COLORS.teal,
        justifyContent: "center",
        alignItems: "center",
        marginBottom: 9,
    },

    brand: {
        fontSize: 18,
        fontWeight: "800",
        letterSpacing: 0.2,
        color: COLORS.charcoal,
    },

    brandCaption: {
        color: COLORS.muted,
        fontSize: 9,
        fontWeight: "700",
        letterSpacing: 1.8,
        marginTop: 5,
    },

    headingSection: {
        marginBottom: 22,
    },

    heading: {
        color: COLORS.charcoal,
        fontWeight: "700",
        letterSpacing: -0.8,
        textAlign: "left",
    },

    subtitle: {
        color: COLORS.muted,
        marginTop: 7,
        lineHeight: 21,
    },

    label: {
        color: COLORS.charcoal,
        fontSize: 10,
        fontWeight: "800",
        letterSpacing: 1,
        marginBottom: 8,
        marginTop: 16,
    },

    inputBox: {
        flexDirection: "row",
        alignItems: "center",
        backgroundColor: COLORS.input,
        borderWidth: 1,
        borderColor: COLORS.border,
        borderRadius: 10,
        paddingHorizontal: 13,
        gap: 10,
    },

    inputError: {
        borderColor: COLORS.terracotta,
    },

    input: {
        flex: 1,
        minWidth: 0,
        color: COLORS.charcoal,
        fontSize: 13,
        ...Platform.select({
            web: {
                outlineStyle: "none",
            },
        }),
    },

    errorText: {
        color: "#B66E50",
        fontSize: 11,
        marginTop: 5,
    },

    forgot: {
        alignSelf: "flex-end",
        marginTop: 13,
        marginBottom: 19,
    },

    forgotText: {
        color: COLORS.teal,
        fontSize: 12,
        fontWeight: "700",
    },

    loginButton: {
        backgroundColor: COLORS.teal,
        borderRadius: 10,
        flexDirection: "row",
        alignItems: "center",
        justifyContent: "center",
        gap: 11,
    },

    loginText: {
        color: COLORS.white,
        fontSize: 14,
        fontWeight: "700",
    },

    disabled: {
        opacity: 0.6,
    },

    divider: {
        flexDirection: "row",
        alignItems: "center",
        gap: 12,
        marginVertical: 21,
    },

    line: {
        flex: 1,
        height: 1,
        backgroundColor: COLORS.border,
    },

    or: {
        color: COLORS.muted,
        fontSize: 9,
        fontWeight: "700",
        letterSpacing: 1,
    },

    googleButton: {
        flexDirection: "row",
        alignItems: "center",
        justifyContent: "center",
        gap: 11,
        backgroundColor: COLORS.white,
        borderWidth: 1,
        borderColor: COLORS.border,
        borderRadius: 10,
    },

    googleText: {
        color: COLORS.charcoal,
        fontSize: 13,
        fontWeight: "600",
    },

    signup: {
        flexDirection: "row",
        justifyContent: "center",
        alignItems: "center",
        flexWrap: "wrap",
        gap: 5,
        marginTop: 23,
    },

    signupText: {
        color: COLORS.muted,
        fontSize: 12,
    },

    signupLink: {
        color: COLORS.teal,
        fontSize: 12,
        fontWeight: "800",
    },

    footer: {
        flexDirection: "row",
        alignItems: "center",
        justifyContent: "center",
        gap: 7,
        borderTopWidth: 1,
        borderTopColor: "#F0ECE5",
        marginTop: 23,
        paddingTop: 16,
    },

    footerText: {
        color: COLORS.muted,
        fontSize: 10,
    },

    message: {
        flexDirection: "row",
        alignItems: "center",
        padding: 10,
        borderRadius: 9,
        gap: 8,
        marginBottom: 8,
    },

    messageText: {
        flex: 1,
        fontSize: 11,
        color: COLORS.charcoal,
        lineHeight: 16,
    },

    success: {
        backgroundColor: COLORS.paleTeal,
    },

    error: {
        backgroundColor: COLORS.paleCoral,
    },

    warning: {
        backgroundColor: "#F5ECDD",
    },
});
