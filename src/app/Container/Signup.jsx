import { Ionicons } from "@expo/vector-icons";
import { router } from "expo-router";
import {
    createUserWithEmailAndPassword,
    updateProfile,
} from "firebase/auth";
import { doc, serverTimestamp, setDoc } from "firebase/firestore";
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
import { auth, db } from "../context/firebase";

// ---------------------------------------------------------------------------
// 4-COLOR GEOMAP SUBSCRIPTION PALETTE
// ---------------------------------------------------------------------------
const colors = {
    cream: "#EFE8DD",
    teal: "#76ABAE",
    dark: "#303841",
    accent: "#FF5722",
    // Supporting neutrals
    white: "#FFFFFF",
    surface: "#F8F5F0",
    muted: "#6B7280",
    border: "#DDD4C6",
    paleTeal: "#E2EFEF",
    paleAccent: "#FFEBE5",
    success: "#0F9D58",
    successBg: "#E6F7F1",
    amber: "#D97706",
};

const STRENGTH_LABELS = ["Too weak", "Weak", "Fair", "Good", "Strong"];
const STRENGTH_COLORS = [
    colors.accent,
    colors.accent,
    colors.amber,
    colors.teal,
    colors.success,
];

const FEATURES = [
    {
        icon: "navigate",
        title: "Real-Time Family Tracking",
        desc: "See live locations and assigned routes on one clean map.",
    },
    {
        icon: "shield-checkmark",
        title: "Private, Invite-Only Groups",
        desc: "Strict group isolation so only your family sees your space.",
    },
    {
        icon: "notifications",
        title: "Instant Off-Route Alerts",
        desc: "Get notified immediately if someone drifts off their path.",
    },
];

const getStrength = (pw) => {
    let score = 0;
    if (pw.length >= 8) score++;
    if (/[a-z]/.test(pw) && /[A-Z]/.test(pw)) score++;
    if (/\d/.test(pw)) score++;
    if (/[^A-Za-z0-9]/.test(pw)) score++;
    return score;
};

// ---------------------------------------------------------------------------
// INPUT FIELD (kept outside Signup so typing never loses focus)
// ---------------------------------------------------------------------------
function InputField({
    label,
    icon,
    value,
    onChangeText,
    placeholder,
    secureTextEntry,
    show,
    toggleShow,
    keyboardType,
    autoCapitalize,
    returnKeyType,
    onSubmitEditing,
}) {
    const [focused, setFocused] = useState(false);

    return (
        <View style={styles.fieldContainer}>
            <Text style={styles.label}>{label}</Text>
            <View
                style={[styles.inputBox, focused && styles.inputBoxFocused]}
            >
                <Ionicons
                    name={icon}
                    size={18}
                    color={focused ? colors.teal : colors.muted}
                />
                <TextInput
                    style={styles.input}
                    value={value}
                    onChangeText={onChangeText}
                    placeholder={placeholder}
                    placeholderTextColor="#9CA3AF"
                    secureTextEntry={secureTextEntry && !show}
                    keyboardType={keyboardType || "default"}
                    autoCapitalize={autoCapitalize || "none"}
                    autoCorrect={false}
                    underlineColorAndroid="transparent"
                    returnKeyType={returnKeyType || "next"}
                    onSubmitEditing={onSubmitEditing}
                    onFocus={() => setFocused(true)}
                    onBlur={() => setFocused(false)}
                />
                {toggleShow && (
                    <TouchableOpacity
                        onPress={toggleShow}
                        activeOpacity={0.7}
                        hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
                    >
                        <Ionicons
                            name={show ? "eye-outline" : "eye-off-outline"}
                            size={19}
                            color={colors.muted}
                        />
                    </TouchableOpacity>
                )}
            </View>
        </View>
    );
}

// ---------------------------------------------------------------------------
// PASSWORD STRENGTH METER
// ---------------------------------------------------------------------------
function StrengthMeter({ password }) {
    if (!password) return null;
    const score = getStrength(password);
    const activeColor = STRENGTH_COLORS[score];

    return (
        <View style={styles.strengthWrap}>
            <View style={styles.strengthBars}>
                {[1, 2, 3, 4].map((i) => (
                    <View
                        key={i}
                        style={[
                            styles.strengthBar,
                            {
                                backgroundColor:
                                    i <= score ? activeColor : colors.border,
                            },
                        ]}
                    />
                ))}
            </View>
            <Text style={[styles.strengthText, { color: activeColor }]}>
                {STRENGTH_LABELS[score]}
            </Text>
        </View>
    );
}

// ---------------------------------------------------------------------------
// SHOWCASE PANEL (desktop only, matches Login.jsx)
// ---------------------------------------------------------------------------
function ShowcasePanel() {
    return (
        <View style={styles.showcasePanel}>
            <View style={styles.showcaseContent}>
                <View style={styles.showcaseBadge}>
                    <View style={styles.liveDot} />
                    <Text style={styles.showcaseBadgeText}>
                        LIVE FAMILY GUARDIAN
                    </Text>
                </View>

                <Text style={styles.showcaseHeading}>
                    Your family space,{"\n"}built for safety.
                </Text>

                <Text style={styles.showcaseSub}>
                    Create your account in seconds to start a private group,
                    assign safe routes, and stay connected in real time.
                </Text>

                <View style={styles.featureList}>
                    {FEATURES.map((f) => (
                        <View key={f.icon} style={styles.featureItem}>
                            <View style={styles.featureIconWrap}>
                                <Ionicons
                                    name={f.icon}
                                    size={18}
                                    color={colors.teal}
                                />
                            </View>
                            <View style={{ flex: 1 }}>
                                <Text style={styles.featureTitle}>
                                    {f.title}
                                </Text>
                                <Text style={styles.featureDesc}>
                                    {f.desc}
                                </Text>
                            </View>
                        </View>
                    ))}
                </View>
            </View>
        </View>
    );
}

// ---------------------------------------------------------------------------
// SIGNUP SCREEN
// ---------------------------------------------------------------------------
export default function Signup() {
    const { width } = useWindowDimensions();
    const [mounted, setMounted] = useState(false);

    useEffect(() => {
        setMounted(true);
    }, []);

    const isMobile = !mounted || width < 600;
    const isDesktop = mounted && width >= 900;

    const [name, setName] = useState("");
    const [email, setEmail] = useState("");
    const [password, setPassword] = useState("");
    const [confirmPassword, setConfirmPassword] = useState("");
    const [showPassword, setShowPassword] = useState(false);
    const [showConfirmPassword, setShowConfirmPassword] = useState(false);
    const [loading, setLoading] = useState(false);
    const [message, setMessage] = useState("");
    const [messageType, setMessageType] = useState("error");

    const showMessage = (text, type = "error") => {
        setMessage(text);
        setMessageType(type);
    };

    // SIGNUP FUNCTION (logic unchanged)
    const handleSignup = async () => {
        if (loading) return;
        setMessage("");

        if (
            !name.trim() ||
            !email.trim() ||
            !password ||
            !confirmPassword
        ) {
            return showMessage("Please fill in all fields.");
        }

        if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
            return showMessage("Please enter a valid email address.");
        }

        if (password.length < 8) {
            return showMessage("Password must contain at least 8 characters.");
        }

        if (password !== confirmPassword) {
            return showMessage("Passwords do not match.");
        }

        try {
            setLoading(true);
            const userCredential = await createUserWithEmailAndPassword(
                auth,
                email.trim(),
                password
            );

            await updateProfile(userCredential.user, {
                displayName: name.trim(),
            });

            await setDoc(doc(db, "users", userCredential.user.uid), {
                name: name.trim(),
                email: email.trim(),
                familyId: null,
                role: "user",
                createdAt: serverTimestamp(),
            });

            showMessage("Account created successfully!", "success");
            router.replace("/Container/Login");
        } catch (error) {
            if (error.code === "auth/email-already-in-use") {
                showMessage("This email is already registered.");
            } else if (error.code === "auth/weak-password") {
                showMessage("Please choose a stronger password.");
            } else if (error.code === "auth/invalid-email") {
                showMessage("Invalid email address.");
            } else if (error.code === "auth/network-request-failed") {
                showMessage("Network error. Please check your internet.");
            } else {
                showMessage(
                    error.message || "Signup failed. Please try again."
                );
            }
        } finally {
            setLoading(false);
        }
    };

    const passwordsMatch =
        confirmPassword.length > 0 && password === confirmPassword;
    const passwordsDiffer =
        confirmPassword.length > 0 && password !== confirmPassword;
    const isSuccess = messageType === "success";

    return (
        <KeyboardAvoidingView
            style={styles.screen}
            behavior={Platform.OS === "ios" ? "padding" : undefined}
        >
            <ScrollView
                style={styles.scrollView}
                contentContainerStyle={[
                    styles.scrollContent,
                    isDesktop && styles.scrollDesktop,
                ]}
                keyboardShouldPersistTaps="handled"
                keyboardDismissMode="none"
                showsVerticalScrollIndicator={false}
            >
                <View
                    style={[
                        styles.shell,
                        isDesktop ? styles.shellDesktop : styles.shellMobile,
                    ]}
                >
                    {/* LEFT PANEL: FORM */}
                    <View
                        style={[
                            styles.formPanel,
                            isDesktop
                                ? styles.formPanelDesktop
                                : styles.formPanelMobile,
                        ]}
                    >
                        <View style={styles.formInner}>
                            {/* BRAND ROW */}
                            <View style={styles.brandRow}>
                                <View style={styles.logoMark}>
                                    <Ionicons
                                        name="navigate"
                                        size={19}
                                        color={colors.white}
                                    />
                                </View>
                                <Text style={styles.brandText}>
                                    geo
                                    <Text style={{ color: colors.teal }}>
                                        map
                                    </Text>
                                    <Text style={{ color: colors.accent }}>
                                        .
                                    </Text>
                                </Text>
                                <View style={styles.planPill}>
                                    <Text style={styles.planPillText}>
                                        GUARDIAN
                                    </Text>
                                </View>
                            </View>

                            {/* HEADING */}
                            <View style={styles.headingBlock}>
                                <Text
                                    style={[
                                        styles.heading,
                                        { fontSize: isMobile ? 27 : 32 },
                                    ]}
                                >
                                    Create your account
                                </Text>
                                <Text style={styles.subtitle}>
                                    Join GeoMap and keep everyone you love
                                    connected.
                                </Text>
                            </View>

                            {/* MESSAGE */}
                            {message !== "" && (
                                <View
                                    style={[
                                        styles.messageBox,
                                        {
                                            backgroundColor: isSuccess
                                                ? colors.successBg
                                                : colors.paleAccent,
                                        },
                                    ]}
                                >
                                    <Ionicons
                                        name={
                                            isSuccess
                                                ? "checkmark-circle"
                                                : "alert-circle"
                                        }
                                        size={18}
                                        color={
                                            isSuccess
                                                ? colors.success
                                                : colors.accent
                                        }
                                    />
                                    <Text style={styles.messageText}>
                                        {message}
                                    </Text>
                                </View>
                            )}

                            {/* FULL NAME */}
                            <InputField
                                label="Full name"
                                icon="person-outline"
                                value={name}
                                onChangeText={setName}
                                placeholder="Enter your full name"
                                autoCapitalize="words"
                            />

                            {/* EMAIL */}
                            <InputField
                                label="Email address"
                                icon="mail-outline"
                                value={email}
                                onChangeText={setEmail}
                                placeholder="name@example.com"
                                keyboardType="email-address"
                            />

                            {/* PASSWORD */}
                            <InputField
                                label="Password"
                                icon="lock-closed-outline"
                                value={password}
                                onChangeText={setPassword}
                                placeholder="Create a password"
                                secureTextEntry
                                show={showPassword}
                                toggleShow={() =>
                                    setShowPassword(!showPassword)
                                }
                            />

                            <StrengthMeter password={password} />

                            {/* CONFIRM PASSWORD */}
                            <InputField
                                label="Confirm password"
                                icon="shield-checkmark-outline"
                                value={confirmPassword}
                                onChangeText={setConfirmPassword}
                                placeholder="Confirm your password"
                                secureTextEntry
                                show={showConfirmPassword}
                                toggleShow={() =>
                                    setShowConfirmPassword(
                                        !showConfirmPassword
                                    )
                                }
                                returnKeyType="done"
                                onSubmitEditing={handleSignup}
                            />

                            {passwordsMatch && (
                                <View style={styles.matchRow}>
                                    <Ionicons
                                        name="checkmark-circle"
                                        size={14}
                                        color={colors.success}
                                    />
                                    <Text
                                        style={[
                                            styles.matchText,
                                            { color: colors.success },
                                        ]}
                                    >
                                        Passwords match
                                    </Text>
                                </View>
                            )}

                            {passwordsDiffer && (
                                <View style={styles.matchRow}>
                                    <Ionicons
                                        name="close-circle"
                                        size={14}
                                        color={colors.accent}
                                    />
                                    <Text
                                        style={[
                                            styles.matchText,
                                            { color: colors.accent },
                                        ]}
                                    >
                                        Passwords do not match
                                    </Text>
                                </View>
                            )}

                            {!password && (
                                <Text style={styles.hint}>
                                    Use at least 8 characters with letters,
                                    numbers, and symbols.
                                </Text>
                            )}

                            {/* PRIMARY SIGNUP CTA */}
                            <TouchableOpacity
                                style={[
                                    styles.signupButton,
                                    loading && { opacity: 0.65 },
                                ]}
                                onPress={handleSignup}
                                disabled={loading}
                                activeOpacity={0.85}
                            >
                                {loading ? (
                                    <ActivityIndicator color={colors.white} />
                                ) : (
                                    <>
                                        <Text style={styles.signupButtonText}>
                                            Create account
                                        </Text>
                                        <Ionicons
                                            name="arrow-forward"
                                            size={18}
                                            color={colors.white}
                                        />
                                    </>
                                )}
                            </TouchableOpacity>

                            {/* LOGIN LINK */}
                            <View style={styles.loginRow}>
                                <Text style={styles.loginPrompt}>
                                    Already have an account?
                                </Text>
                                <TouchableOpacity
                                    onPress={() =>
                                        router.push("/Container/Login")
                                    }
                                    hitSlop={{
                                        top: 8,
                                        bottom: 8,
                                        left: 8,
                                        right: 8,
                                    }}
                                >
                                    <Text style={styles.loginLink}>
                                        Sign in
                                    </Text>
                                </TouchableOpacity>
                            </View>

                            {/* TRUST FOOTER */}
                            <View style={styles.footer}>
                                <Ionicons
                                    name="shield-checkmark"
                                    size={14}
                                    color={colors.teal}
                                />
                                <Text style={styles.footerText}>
                                    © 2026 GeoMap · Private family space
                                </Text>
                            </View>
                        </View>
                    </View>

                    {/* RIGHT PANEL: DESKTOP SHOWCASE */}
                    {isDesktop && <ShowcasePanel />}
                </View>
            </ScrollView>
        </KeyboardAvoidingView>
    );
}

// ---------------------------------------------------------------------------
// STYLES
// ---------------------------------------------------------------------------
const styles = StyleSheet.create({
    screen: {
        flex: 1,
        backgroundColor: colors.cream,
    },
    scrollView: {
        flex: 1,
        width: "100%",
    },
    scrollContent: {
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
        backgroundColor: colors.white,
        borderRadius: 24,
        borderWidth: 1,
        borderColor: colors.border,
        overflow: "hidden",
        shadowColor: colors.dark,
        shadowOpacity: 0.08,
        shadowRadius: 24,
        shadowOffset: { width: 0, height: 10 },
        elevation: 4,
    },
    shellDesktop: {
        maxWidth: 1040,
        minHeight: 640,
        flexDirection: "row",
    },
    shellMobile: {
        maxWidth: 460,
    },

    // FORM PANEL
    formPanel: {
        backgroundColor: colors.white,
        justifyContent: "center",
        alignItems: "center",
    },
    formPanelDesktop: {
        flex: 1.08,
        paddingVertical: 40,
        paddingHorizontal: 48,
    },
    formPanelMobile: {
        paddingVertical: 28,
        paddingHorizontal: 22,
    },
    formInner: {
        width: "100%",
        maxWidth: 390,
    },

    // BRAND
    brandRow: {
        flexDirection: "row",
        alignItems: "center",
        gap: 10,
        marginBottom: 22,
    },
    logoMark: {
        width: 36,
        height: 36,
        borderRadius: 11,
        backgroundColor: colors.teal,
        justifyContent: "center",
        alignItems: "center",
    },
    brandText: {
        fontSize: 22,
        fontWeight: "800",
        color: colors.dark,
        letterSpacing: -0.8,
    },
    planPill: {
        backgroundColor: colors.cream,
        borderWidth: 1,
        borderColor: colors.border,
        paddingHorizontal: 8,
        paddingVertical: 3,
        borderRadius: 999,
        marginLeft: 2,
    },
    planPillText: {
        fontSize: 9,
        fontWeight: "800",
        color: colors.dark,
        letterSpacing: 1.1,
    },

    // HEADING
    headingBlock: {
        marginBottom: 20,
    },
    heading: {
        color: colors.dark,
        fontWeight: "800",
        letterSpacing: -0.8,
    },
    subtitle: {
        color: colors.muted,
        fontSize: 14,
        lineHeight: 20,
        marginTop: 6,
    },

    // INPUTS
    fieldContainer: {
        marginBottom: 13,
        width: "100%",
    },
    label: {
        color: colors.dark,
        fontWeight: "700",
        fontSize: 12,
        marginBottom: 6,
    },
    inputBox: {
        height: 48,
        flexDirection: "row",
        alignItems: "center",
        borderWidth: 1.5,
        borderColor: colors.border,
        borderRadius: 12,
        paddingHorizontal: 14,
        gap: 10,
        backgroundColor: colors.surface,
    },
    inputBoxFocused: {
        borderColor: colors.teal,
        backgroundColor: colors.white,
    },
    input: {
        flex: 1,
        height: "100%",
        color: colors.dark,
        fontSize: 14,
        padding: 0,
        ...(Platform.OS === "web" ? { outlineStyle: "none" } : {}),
    },

    // STRENGTH METER & HINTS
    strengthWrap: {
        flexDirection: "row",
        alignItems: "center",
        gap: 10,
        marginTop: -4,
        marginBottom: 12,
    },
    strengthBars: {
        flex: 1,
        flexDirection: "row",
        gap: 5,
    },
    strengthBar: {
        flex: 1,
        height: 4,
        borderRadius: 2,
    },
    strengthText: {
        fontSize: 11,
        fontWeight: "700",
        minWidth: 56,
        textAlign: "right",
    },
    matchRow: {
        flexDirection: "row",
        alignItems: "center",
        gap: 5,
        marginTop: -4,
        marginBottom: 12,
    },
    matchText: {
        fontSize: 11,
        fontWeight: "600",
    },
    hint: {
        color: colors.muted,
        fontSize: 11,
        lineHeight: 16,
        marginTop: -2,
        marginBottom: 12,
    },

    // MESSAGE
    messageBox: {
        flexDirection: "row",
        alignItems: "center",
        gap: 9,
        padding: 12,
        borderRadius: 12,
        marginBottom: 16,
    },
    messageText: {
        flex: 1,
        fontSize: 12,
        fontWeight: "600",
        color: colors.dark,
        lineHeight: 17,
    },

    // PRIMARY CTA
    signupButton: {
        height: 50,
        backgroundColor: colors.accent,
        borderRadius: 12,
        flexDirection: "row",
        alignItems: "center",
        justifyContent: "center",
        gap: 8,
        marginTop: 8,
    },
    signupButtonText: {
        color: colors.white,
        fontSize: 15,
        fontWeight: "800",
    },

    // FOOTER LINKS
    loginRow: {
        flexDirection: "row",
        justifyContent: "center",
        alignItems: "center",
        gap: 5,
        marginTop: 20,
        flexWrap: "wrap",
    },
    loginPrompt: {
        color: colors.muted,
        fontSize: 13,
    },
    loginLink: {
        color: colors.dark,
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
        borderTopColor: colors.cream,
        marginTop: 22,
        paddingTop: 14,
    },
    footerText: {
        color: colors.muted,
        fontSize: 11,
        fontWeight: "500",
    },

    // RIGHT SHOWCASE PANEL (DESKTOP)
    showcasePanel: {
        flex: 0.92,
        backgroundColor: colors.dark,
        padding: 44,
        justifyContent: "center",
        borderLeftWidth: 4,
        borderLeftColor: colors.teal,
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
        backgroundColor: colors.accent,
    },
    showcaseBadgeText: {
        color: colors.cream,
        fontSize: 10,
        fontWeight: "800",
        letterSpacing: 1.2,
    },
    showcaseHeading: {
        color: colors.white,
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
        color: colors.white,
        fontSize: 14,
        fontWeight: "700",
    },
    featureDesc: {
        color: "#A8B3BD",
        fontSize: 12,
        marginTop: 2,
    },
});