import { FontAwesome, Ionicons } from "@expo/vector-icons";
import * as Google from "expo-auth-session/providers/google";
import { useRouter } from "expo-router";
import * as WebBrowser from "expo-web-browser";
import {
    GoogleAuthProvider,
    sendPasswordResetEmail,
    signInWithCredential,
    signInWithEmailAndPassword,
} from "firebase/auth";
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
import { auth } from "../context/firebase";

WebBrowser.maybeCompleteAuthSession();

// 4-Color GeoMap Subscription Palette
const COLORS = {
    cream: "#EFE8DD",
    teal: "#76ABAE",
    dark: "#303841",
    accent: "#FF5722",
    // Supporting neutrals derived from the 4 core colors
    white: "#FFFFFF",
    surface: "#F8F5F0",
    muted: "#6B7280",
    border: "#DDD4C6",
    paleTeal: "#E2EFEF",
    paleAccent: "#FFEBE5",
    warningBg: "#FEF3C7",
};

export default function Login() {
    const router = useRouter();
    const { width } = useWindowDimensions();

    // Keep the first server and browser render identical.
    const [mounted, setMounted] = useState(false);
    useEffect(() => {
        setMounted(true);
    }, []);

    const isDesktop = mounted && width >= 900;
    const isMobile = !mounted || width < 600;

    const [email, setEmail] = useState("");
    const [password, setPassword] = useState("");
    const [showPassword, setShowPassword] = useState(false);
    const [focusedField, setFocusedField] = useState(null);
    const [loading, setLoading] = useState(false);
    const [googleLoading, setGoogleLoading] = useState(false);
    const [errors, setErrors] = useState({});
    const [message, setMessage] = useState(null);

    // Google Sign In
    const [request, response, promptAsync] = Google.useIdTokenAuthRequest({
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
        } else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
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
            showMessage("success", `Welcome ${userCredential.user.email}`);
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
                    const credential = GoogleAuthProvider.credential(id_token);
                    const result = await signInWithCredential(auth, credential);
                    showMessage("success", `Welcome ${result.user.email}`);
                    console.log("Google User:", result.user.uid);
                    router.replace("/");
                } catch (error) {
                    showMessage("error", "Google authentication failed.");
                    console.log(error);
                } finally {
                    setGoogleLoading(false);
                }
            }

            if (response?.type === "error") {
                showMessage("error", "Google sign-in was unsuccessful.");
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
            showMessage("success", "Password reset email sent successfully.");
        } catch (error) {
            showMessage("error", "Unable to send password reset email.");
            console.log(error.code);
        }
    };

    return (
        <KeyboardAvoidingView
            style={styles.main}
            behavior={Platform.OS === "ios" ? "padding" : undefined}
        >
            <ScrollView
                contentContainerStyle={[
                    styles.scroll,
                    isDesktop && styles.scrollDesktop,
                ]}
                keyboardShouldPersistTaps="handled"
                showsVerticalScrollIndicator={false}
            >
                <View
                    style={[
                        styles.shell,
                        isDesktop ? styles.shellDesktop : styles.shellMobile,
                    ]}
                >
                    {/* LEFT PANEL: CLAUDE-STYLE CLEAN LOGIN FORM */}
                    <View
                        style={[
                            styles.formPanel,
                            isDesktop
                                ? styles.formPanelDesktop
                                : styles.formPanelMobile,
                        ]}
                    >
                        <View style={styles.formInner}>
                            {/* Brand Row */}
                            <View style={styles.brandRow}>
                                <View style={styles.logoMark}>
                                    <Ionicons
                                        name="navigate"
                                        size={19}
                                        color={COLORS.white}
                                    />
                                </View>
                                <Text style={styles.brandText}>
                                    geo
                                    <Text style={{ color: COLORS.teal }}>
                                        map
                                    </Text>
                                    <Text style={{ color: COLORS.accent }}>
                                        .
                                    </Text>
                                </Text>
                                <View style={styles.planPill}>
                                    <Text style={styles.planPillText}>
                                        GUARDIAN
                                    </Text>
                                </View>
                            </View>

                            {/* Editorial Heading */}
                            <View style={styles.headingBlock}>
                                <Text
                                    style={[
                                        styles.heading,
                                        { fontSize: isMobile ? 28 : 34 },
                                    ]}
                                >
                                    Welcome back
                                </Text>
                                <Text style={styles.subtitle}>
                                    Sign in to monitor live routes and keep your
                                    family space connected.
                                </Text>
                            </View>

                            {/* Feedback Message */}
                            {message && (
                                <View
                                    style={[
                                        styles.messageBox,
                                        message.type === "success"
                                            ? styles.msgSuccess
                                            : message.type === "error"
                                                ? styles.msgError
                                                : styles.msgWarning,
                                    ]}
                                >
                                    <Ionicons
                                        name={
                                            message.type === "success"
                                                ? "checkmark-circle"
                                                : message.type === "error"
                                                    ? "alert-circle"
                                                    : "information-circle"
                                        }
                                        size={18}
                                        color={
                                            message.type === "success"
                                                ? COLORS.teal
                                                : message.type === "error"
                                                    ? COLORS.accent
                                                    : COLORS.dark
                                        }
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
                                            size={16}
                                            color={COLORS.dark}
                                        />
                                    </TouchableOpacity>
                                </View>
                            )}

                            {/* Google Continue Button (Prominent SaaS Style) */}
                            <TouchableOpacity
                                style={[
                                    styles.googleButton,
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
                                            size={17}
                                            color="#4285F4"
                                        />
                                        <Text style={styles.googleText}>
                                            Continue with Google
                                        </Text>
                                    </>
                                )}
                            </TouchableOpacity>

                            {/* Divider */}
                            <View style={styles.divider}>
                                <View style={styles.line} />
                                <Text style={styles.orText}>OR</Text>
                                <View style={styles.line} />
                            </View>

                            {/* Email Input */}
                            <Text style={styles.label}>Email address</Text>
                            <View
                                style={[
                                    styles.inputBox,
                                    focusedField === "email" &&
                                    styles.inputFocused,
                                    errors.email && styles.inputError,
                                ]}
                            >
                                <Ionicons
                                    name="mail-outline"
                                    size={18}
                                    color={
                                        focusedField === "email"
                                            ? COLORS.teal
                                            : COLORS.muted
                                    }
                                />
                                <TextInput
                                    style={styles.input}
                                    placeholder="name@example.com"
                                    placeholderTextColor="#9CA3AF"
                                    value={email}
                                    onFocus={() => setFocusedField("email")}
                                    onBlur={() => setFocusedField(null)}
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

                            {/* Password Input */}
                            <View style={styles.passwordLabelRow}>
                                <Text style={styles.label}>Password</Text>
                                <TouchableOpacity onPress={forgotPassword}>
                                    <Text style={styles.forgotText}>
                                        Forgot password?
                                    </Text>
                                </TouchableOpacity>
                            </View>
                            <View
                                style={[
                                    styles.inputBox,
                                    focusedField === "password" &&
                                    styles.inputFocused,
                                    errors.password && styles.inputError,
                                ]}
                            >
                                <Ionicons
                                    name="lock-closed-outline"
                                    size={18}
                                    color={
                                        focusedField === "password"
                                            ? COLORS.teal
                                            : COLORS.muted
                                    }
                                />
                                <TextInput
                                    style={styles.input}
                                    placeholder="Enter your password"
                                    placeholderTextColor="#9CA3AF"
                                    value={password}
                                    onFocus={() => setFocusedField("password")}
                                    onBlur={() => setFocusedField(null)}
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
                                        setShowPassword((prev) => !prev)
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
                                        size={19}
                                        color={COLORS.muted}
                                    />
                                </TouchableOpacity>
                            </View>
                            {errors.password ? (
                                <Text style={styles.errorText}>
                                    {errors.password}
                                </Text>
                            ) : null}

                            {/* Primary Sign In CTA */}
                            <TouchableOpacity
                                style={[
                                    styles.loginButton,
                                    (loading || googleLoading) &&
                                    styles.disabled,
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
                                            Continue with email
                                        </Text>
                                        <Ionicons
                                            name="arrow-forward"
                                            size={18}
                                            color={COLORS.white}
                                        />
                                    </>
                                )}
                            </TouchableOpacity>

                            {/* Signup Link */}
                            <View style={styles.signupRow}>
                                <Text style={styles.signupText}>
                                    Don't have a family space yet?
                                </Text>
                                <TouchableOpacity
                                    onPress={() =>
                                        router.push("/Container/Signup")
                                    }
                                >
                                    <Text style={styles.signupLink}>
                                        Create account
                                    </Text>
                                </TouchableOpacity>
                            </View>

                            {/* Trust Footer */}
                            <View style={styles.footer}>
                                <Ionicons
                                    name="shield-checkmark"
                                    size={14}
                                    color={COLORS.teal}
                                />
                                <Text style={styles.footerText}>
                                    Private group isolation · End-to-end family
                                    control
                                </Text>
                            </View>
                        </View>
                    </View>

                    {/* RIGHT PANEL: DESKTOP SUBSCRIPTION SHOWCASE */}
                    {isDesktop && (
                        <View style={styles.showcasePanel}>
                            <View style={styles.showcaseContent}>
                                <View style={styles.showcaseBadge}>
                                    <View style={styles.liveDot} />
                                    <Text style={styles.showcaseBadgeText}>
                                        LIVE FAMILY GUARDIAN
                                    </Text>
                                </View>

                                <Text style={styles.showcaseHeading}>
                                    Peace of mind,{"\n"}mapped in real time.
                                </Text>

                                <Text style={styles.showcaseSub}>
                                    Assign safe routes, monitor live arrival,
                                    and receive instant off-route alerts—all
                                    inside your private family group.
                                </Text>

                                {/* Feature Cards */}
                                <View style={styles.featureList}>
                                    <ShowcaseFeature
                                        icon="navigate"
                                        title="Route Assignment"
                                        desc="Set start-to-end paths for any family member."
                                    />
                                    <ShowcaseFeature
                                        icon="notifications"
                                        title="Instant Off-Route Alarms"
                                        desc="Immediate alerts if a member drifts off path."
                                    />
                                    <ShowcaseFeature
                                        icon="lock-closed"
                                        title="Zero Cross-Group Visibility"
                                        desc="Strict group isolation keeps your data private."
                                    />
                                </View>
                            </View>
                        </View>
                    )}
                </View>
            </ScrollView>
        </KeyboardAvoidingView>
    );
}

function ShowcaseFeature({ icon, title, desc }) {
    return (
        <View style={styles.featureItem}>
            <View style={styles.featureIconWrap}>
                <Ionicons name={icon} size={18} color={COLORS.teal} />
            </View>
            <View style={{ flex: 1 }}>
                <Text style={styles.featureTitle}>{title}</Text>
                <Text style={styles.featureDesc}>{desc}</Text>
            </View>
        </View>
    );
}

const styles = StyleSheet.create({
    main: {
        flex: 1,
        backgroundColor: COLORS.cream,
    },
    scroll: {
        flexGrow: 1,
        justifyContent: "center",
        alignItems: "center",
        padding: 16,
    },
    scrollDesktop: {
        padding: 28,
    },
    shell: {
        width: "100%",
        backgroundColor: COLORS.white,
        borderRadius: 24,
        borderWidth: 1,
        borderColor: COLORS.border,
        overflow: "hidden",
        shadowColor: COLORS.dark,
        shadowOpacity: 0.08,
        shadowRadius: 24,
        shadowOffset: { width: 0, height: 10 },
        elevation: 4,
    },
    shellDesktop: {
        maxWidth: 1040,
        minHeight: 620,
        flexDirection: "row",
    },
    shellMobile: {
        maxWidth: 440,
    },

    // FORM PANEL
    formPanel: {
        backgroundColor: COLORS.white,
        justifyContent: "center",
        alignItems: "center",
    },
    formPanelDesktop: {
        flex: 1.05,
        paddingVertical: 44,
        paddingHorizontal: 48,
    },
    formPanelMobile: {
        paddingVertical: 28,
        paddingHorizontal: 22,
    },
    formInner: {
        width: "100%",
        maxWidth: 380,
    },

    // BRAND
    brandRow: {
        flexDirection: "row",
        alignItems: "center",
        gap: 10,
        marginBottom: 26,
    },
    logoMark: {
        width: 36,
        height: 36,
        borderRadius: 11,
        backgroundColor: COLORS.teal,
        justifyContent: "center",
        alignItems: "center",
    },
    brandText: {
        fontSize: 22,
        fontWeight: "800",
        color: COLORS.dark,
        letterSpacing: -0.8,
    },
    planPill: {
        backgroundColor: COLORS.cream,
        borderWidth: 1,
        borderColor: COLORS.border,
        paddingHorizontal: 8,
        paddingVertical: 3,
        borderRadius: 999,
        marginLeft: 2,
    },
    planPillText: {
        fontSize: 9,
        fontWeight: "800",
        color: COLORS.dark,
        letterSpacing: 1.1,
    },

    // HEADING
    headingBlock: {
        marginBottom: 22,
    },
    heading: {
        color: COLORS.dark,
        fontWeight: "800",
        letterSpacing: -1,
    },
    subtitle: {
        color: COLORS.muted,
        fontSize: 14,
        lineHeight: 21,
        marginTop: 6,
    },

    // MESSAGE
    messageBox: {
        flexDirection: "row",
        alignItems: "center",
        padding: 12,
        borderRadius: 12,
        gap: 9,
        marginBottom: 16,
    },
    msgSuccess: {
        backgroundColor: COLORS.paleTeal,
    },
    msgError: {
        backgroundColor: COLORS.paleAccent,
    },
    msgWarning: {
        backgroundColor: COLORS.warningBg,
    },
    messageText: {
        flex: 1,
        fontSize: 12,
        fontWeight: "600",
        color: COLORS.dark,
        lineHeight: 17,
    },

    // GOOGLE BUTTON
    googleButton: {
        height: 48,
        flexDirection: "row",
        alignItems: "center",
        justifyContent: "center",
        gap: 10,
        backgroundColor: COLORS.surface,
        borderWidth: 1,
        borderColor: COLORS.border,
        borderRadius: 12,
    },
    googleText: {
        color: COLORS.dark,
        fontSize: 14,
        fontWeight: "700",
    },

    // DIVIDER
    divider: {
        flexDirection: "row",
        alignItems: "center",
        gap: 12,
        marginVertical: 20,
    },
    line: {
        flex: 1,
        height: 1,
        backgroundColor: COLORS.border,
    },
    orText: {
        color: COLORS.muted,
        fontSize: 11,
        fontWeight: "700",
        letterSpacing: 0.8,
    },

    // INPUTS
    label: {
        color: COLORS.dark,
        fontSize: 12,
        fontWeight: "700",
        marginBottom: 7,
    },
    passwordLabelRow: {
        flexDirection: "row",
        justifyContent: "space-between",
        alignItems: "center",
        marginTop: 14,
    },
    forgotText: {
        color: COLORS.teal,
        fontSize: 12,
        fontWeight: "700",
        marginBottom: 7,
    },
    inputBox: {
        height: 48,
        flexDirection: "row",
        alignItems: "center",
        backgroundColor: COLORS.surface,
        borderWidth: 1.5,
        borderColor: COLORS.border,
        borderRadius: 12,
        paddingHorizontal: 14,
        gap: 10,
    },
    inputFocused: {
        borderColor: COLORS.teal,
        backgroundColor: COLORS.white,
    },
    inputError: {
        borderColor: COLORS.accent,
    },
    input: {
        flex: 1,
        minWidth: 0,
        color: COLORS.dark,
        fontSize: 14,
        ...Platform.select({
            web: { outlineStyle: "none" },
        }),
    },
    errorText: {
        color: COLORS.accent,
        fontSize: 11,
        fontWeight: "600",
        marginTop: 5,
    },

    // PRIMARY CTA
    loginButton: {
        height: 50,
        backgroundColor: COLORS.accent,
        borderRadius: 12,
        flexDirection: "row",
        alignItems: "center",
        justifyContent: "center",
        gap: 8,
        marginTop: 22,
    },
    loginText: {
        color: COLORS.white,
        fontSize: 15,
        fontWeight: "800",
    },
    disabled: {
        opacity: 0.6,
    },

    // SIGNUP & FOOTER
    signupRow: {
        flexDirection: "row",
        justifyContent: "center",
        alignItems: "center",
        flexWrap: "wrap",
        gap: 5,
        marginTop: 22,
    },
    signupText: {
        color: COLORS.muted,
        fontSize: 13,
    },
    signupLink: {
        color: COLORS.dark,
        fontSize: 13,
        fontWeight: "800",
        textDecorationLine: "underline",
    },
    footer: {
        flexDirection: "row",
        alignItems: "center",
        justifyContent: "center",
        gap: 6,
        borderTopWidth: 1,
        borderTopColor: COLORS.cream,
        marginTop: 24,
        paddingTop: 16,
    },
    footerText: {
        color: COLORS.muted,
        fontSize: 11,
        fontWeight: "500",
    },

    // RIGHT SHOWCASE PANEL (DESKTOP)
    showcasePanel: {
        flex: 0.95,
        backgroundColor: COLORS.dark,
        padding: 44,
        justifyContent: "center",
        borderLeftWidth: 4,
        borderLeftColor: COLORS.teal,
    },
    showcaseContent: {
        gap: 18,
    },
    showcaseBadge: {
        flexDirection: "row",
        alignItems: "center",
        alignSelf: "flex-start",
        gap: 8,
        backgroundColor: "rgba(118, 171, 174, 0.16)",
        borderWidth: 1,
        borderColor: "rgba(118, 171, 174, 0.35)",
        paddingHorizontal: 12,
        paddingVertical: 6,
        borderRadius: 999,
    },
    liveDot: {
        width: 8,
        height: 8,
        borderRadius: 4,
        backgroundColor: COLORS.accent,
    },
    showcaseBadgeText: {
        color: COLORS.cream,
        fontSize: 10,
        fontWeight: "800",
        letterSpacing: 1.2,
    },
    showcaseHeading: {
        color: COLORS.white,
        fontSize: 32,
        fontWeight: "800",
        lineHeight: 40,
        letterSpacing: -0.8,
    },
    showcaseSub: {
        color: "#C5CED6",
        fontSize: 14,
        lineHeight: 22,
    },
    featureList: {
        marginTop: 10,
        gap: 14,
    },
    featureItem: {
        flexDirection: "row",
        alignItems: "center",
        gap: 14,
        backgroundColor: "rgba(255, 255, 255, 0.05)",
        borderWidth: 1,
        borderColor: "rgba(255, 255, 255, 0.08)",
        padding: 14,
        borderRadius: 14,
    },
    featureIconWrap: {
        width: 38,
        height: 38,
        borderRadius: 10,
        backgroundColor: "rgba(118, 171, 174, 0.15)",
        justifyContent: "center",
        alignItems: "center",
    },
    featureTitle: {
        color: COLORS.white,
        fontSize: 14,
        fontWeight: "700",
    },
    featureDesc: {
        color: "#A8B3BD",
        fontSize: 12,
        marginTop: 2,
    },
});