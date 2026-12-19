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

import { Ionicons } from "@expo/vector-icons";
import { router } from "expo-router";

import {
    createUserWithEmailAndPassword,
    updateProfile,
} from "firebase/auth";

import { doc, serverTimestamp, setDoc } from "firebase/firestore";
import { auth, db } from "../context/firebase";

// ---------------------------------------------------------------------------
// THEME
// ---------------------------------------------------------------------------
const colors = {
    cream: "#EFE8DD",
    teal: "#76ABAE",
    tealDark: "#5E9296",
    tealSoft: "#E4EFF0",
    dark: "#303841",
    darkSoft: "#3B444E",
    coral: "#D98268",
    muted: "#747B80",
    border: "#D8D0C4",
    white: "#FFFFFF",
    inputBg: "#FBFAF8",
    success: "#26834C",
    successBg: "#DCEFE4",
    error: "#B94E3C",
    errorBg: "#F9E3DD",
};

const STRENGTH_LABELS = ["Too weak", "Weak", "Fair", "Good", "Strong"];
const STRENGTH_COLORS = [colors.error, colors.error, "#D9A441", colors.teal, colors.success];

const FEATURES = [
    { icon: "navigate-outline", text: "Real-time family location sharing" },
    { icon: "shield-checkmark-outline", text: "Private, invitation-only groups" },
    { icon: "notifications-outline", text: "Instant arrival and safety alerts" },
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
                style={[
                    styles.inputBox,
                    focused && styles.inputBoxFocused,
                ]}
            >
                <Ionicons
                    name={icon}
                    size={19}
                    color={focused ? colors.teal : colors.muted}
                />

                <TextInput
                    style={styles.input}
                    value={value}
                    onChangeText={onChangeText}
                    placeholder={placeholder}
                    placeholderTextColor="#A8ADB0"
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
                            size={20}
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
                            { backgroundColor: i <= score ? activeColor : colors.border },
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
// BRAND PANEL (desktop only)
// ---------------------------------------------------------------------------
function BrandPanel() {
    return (
        <View style={styles.brandPanel}>
            <View style={styles.brandLogo}>
                <Ionicons name="location" size={26} color={colors.dark} />
            </View>

            <Text style={styles.brandTitle}>GeoConnect</Text>
            <Text style={styles.brandSubtitle}>
                The simple, private way to keep everyone you love close.
            </Text>

            <View style={styles.featureList}>
                {FEATURES.map((f) => (
                    <View key={f.icon} style={styles.featureRow}>
                        <View style={styles.featureIcon}>
                            <Ionicons name={f.icon} size={18} color={colors.teal} />
                        </View>
                        <Text style={styles.featureText}>{f.text}</Text>
                    </View>
                ))}
            </View>
        </View>
    );
}

// ---------------------------------------------------------------------------
// SIGNUP SCREEN
// ---------------------------------------------------------------------------
export default function Signup() {
    const { width, height } = useWindowDimensions();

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
                showMessage(error.message || "Signup failed. Please try again.");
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
                    {
                        minHeight: height,
                        padding: isMobile ? 16 : 30,
                    },
                ]}
                keyboardShouldPersistTaps="handled"
                keyboardDismissMode="none"
                showsVerticalScrollIndicator={false}
            >
                <View
                    style={[
                        styles.card,
                        {
                            maxWidth: isDesktop ? 920 : 460,
                            flexDirection: isDesktop ? "row" : "column",
                        },
                    ]}
                >
                    {isDesktop && <BrandPanel />}

                    <View
                        style={[
                            styles.formPanel,
                            { padding: isMobile ? 22 : 36 },
                        ]}
                    >
                        {/* MOBILE / TABLET LOGO */}
                        {!isDesktop && (
                            <View style={styles.logoContainer}>
                                <View style={styles.logo}>
                                    <Ionicons
                                        name="location"
                                        size={28}
                                        color={colors.dark}
                                    />
                                </View>
                            </View>
                        )}

                        {/* HEADING */}
                        <Text
                            style={[
                                styles.heading,
                                {
                                    fontSize: isMobile ? 25 : 28,
                                    textAlign: isDesktop ? "left" : "center",
                                },
                            ]}
                        >
                            Create your account
                        </Text>

                        <Text
                            style={[
                                styles.subtitle,
                                { textAlign: isDesktop ? "left" : "center" },
                            ]}
                        >
                            Join GeoConnect and keep your family connected.
                        </Text>

                        {/* MESSAGE */}
                        {message !== "" && (
                            <View
                                style={[
                                    styles.messageBox,
                                    {
                                        backgroundColor: isSuccess
                                            ? colors.successBg
                                            : colors.errorBg,
                                    },
                                ]}
                            >
                                <Ionicons
                                    name={
                                        isSuccess
                                            ? "checkmark-circle"
                                            : "alert-circle"
                                    }
                                    size={19}
                                    color={isSuccess ? colors.success : colors.error}
                                />

                                <Text
                                    style={[
                                        styles.messageText,
                                        { color: isSuccess ? colors.success : colors.error },
                                    ]}
                                >
                                    {message}
                                </Text>
                            </View>
                        )}

                        {/* FULL NAME */}
                        <InputField
                            label="Full Name"
                            icon="person-outline"
                            value={name}
                            onChangeText={setName}
                            placeholder="Enter your full name"
                            autoCapitalize="words"
                        />

                        {/* EMAIL */}
                        <InputField
                            label="Email Address"
                            icon="mail-outline"
                            value={email}
                            onChangeText={setEmail}
                            placeholder="you@example.com"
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
                            toggleShow={() => setShowPassword(!showPassword)}
                        />

                        <StrengthMeter password={password} />

                        {/* CONFIRM PASSWORD */}
                        <InputField
                            label="Confirm Password"
                            icon="shield-checkmark-outline"
                            value={confirmPassword}
                            onChangeText={setConfirmPassword}
                            placeholder="Confirm your password"
                            secureTextEntry
                            show={showConfirmPassword}
                            toggleShow={() =>
                                setShowConfirmPassword(!showConfirmPassword)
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
                                <Text style={[styles.matchText, { color: colors.success }]}>
                                    Passwords match
                                </Text>
                            </View>
                        )}

                        {passwordsDiffer && (
                            <View style={styles.matchRow}>
                                <Ionicons
                                    name="close-circle"
                                    size={14}
                                    color={colors.error}
                                />
                                <Text style={[styles.matchText, { color: colors.error }]}>
                                    Passwords do not match
                                </Text>
                            </View>
                        )}

                        {!password && (
                            <Text style={styles.hint}>
                                Use at least 8 characters. Mix letters, numbers and symbols for a stronger password.
                            </Text>
                        )}

                        {/* SIGNUP BUTTON */}
                        <TouchableOpacity
                            style={[
                                styles.signupButton,
                                { height: isMobile ? 50 : 54 },
                                loading && { opacity: 0.7 },
                            ]}
                            onPress={handleSignup}
                            disabled={loading}
                            activeOpacity={0.85}
                        >
                            {loading ? (
                                <ActivityIndicator color="#FFFFFF" />
                            ) : (
                                <>
                                    <Text style={styles.signupButtonText}>
                                        Create Account
                                    </Text>

                                    <Ionicons
                                        name="arrow-forward"
                                        size={19}
                                        color="#FFFFFF"
                                    />
                                </>
                            )}
                        </TouchableOpacity>

                        {/* LOGIN LINK */}
                        <View style={styles.footer}>
                            <Text style={styles.footerText}>
                                Already have an account?{" "}
                            </Text>

                            <TouchableOpacity
                                onPress={() => router.push("/Container/Login")}
                                hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                            >
                                <Text style={styles.loginText}>Sign In</Text>
                            </TouchableOpacity>
                        </View>
                    </View>
                </View>

                {/* COPYRIGHT */}
                <Text style={styles.bottomText}>
                    © 2026 GeoConnect. All Rights Reserved.
                </Text>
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
        width: "100%",
    },

    card: {
        width: "100%",
        alignSelf: "center",
        backgroundColor: colors.white,
        borderRadius: 24,
        borderWidth: 1,
        borderColor: colors.border,
        overflow: "hidden",
        elevation: 6,
        shadowColor: colors.dark,
        shadowOpacity: 0.1,
        shadowRadius: 20,
        shadowOffset: { width: 0, height: 8 },
    },

    // Brand panel
    brandPanel: {
        flex: 1,
        backgroundColor: colors.dark,
        padding: 40,
        justifyContent: "center",
    },

    brandLogo: {
        width: 52,
        height: 52,
        borderRadius: 16,
        backgroundColor: colors.teal,
        justifyContent: "center",
        alignItems: "center",
        marginBottom: 22,
    },

    brandTitle: {
        color: colors.white,
        fontSize: 30,
        fontWeight: "800",
    },

    brandSubtitle: {
        color: "#B9C0C6",
        fontSize: 14,
        lineHeight: 21,
        marginTop: 10,
        marginBottom: 34,
    },

    featureList: {
        gap: 16,
    },

    featureRow: {
        flexDirection: "row",
        alignItems: "center",
        gap: 12,
    },

    featureIcon: {
        width: 36,
        height: 36,
        borderRadius: 11,
        backgroundColor: colors.darkSoft,
        justifyContent: "center",
        alignItems: "center",
    },

    featureText: {
        color: "#E3E7EA",
        fontSize: 13,
        flex: 1,
    },

    // Form panel
    formPanel: {
        flex: 1.15,
        width: "100%",
    },

    logoContainer: {
        alignItems: "center",
        marginBottom: 16,
    },

    logo: {
        width: 56,
        height: 56,
        borderRadius: 18,
        backgroundColor: colors.teal,
        justifyContent: "center",
        alignItems: "center",
    },

    heading: {
        color: colors.dark,
        fontWeight: "800",
    },

    subtitle: {
        color: colors.muted,
        fontSize: 13,
        marginTop: 6,
        marginBottom: 22,
    },

    fieldContainer: {
        marginBottom: 14,
        width: "100%",
    },

    label: {
        color: colors.dark,
        fontWeight: "700",
        fontSize: 13,
        marginBottom: 7,
    },

    inputBox: {
        height: 52,
        flexDirection: "row",
        alignItems: "center",
        borderWidth: 1.5,
        borderColor: colors.border,
        borderRadius: 12,
        paddingHorizontal: 14,
        gap: 10,
        backgroundColor: colors.inputBg,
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

    // Strength meter
    strengthWrap: {
        flexDirection: "row",
        alignItems: "center",
        gap: 10,
        marginTop: -6,
        marginBottom: 14,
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
        minWidth: 58,
        textAlign: "right",
    },

    matchRow: {
        flexDirection: "row",
        alignItems: "center",
        gap: 5,
        marginTop: -6,
        marginBottom: 14,
    },

    matchText: {
        fontSize: 11,
        fontWeight: "600",
    },

    hint: {
        color: colors.muted,
        fontSize: 11,
        lineHeight: 16,
        marginTop: -4,
        marginBottom: 14,
    },

    messageBox: {
        flexDirection: "row",
        alignItems: "center",
        gap: 9,
        padding: 12,
        borderRadius: 10,
        marginBottom: 16,
    },

    messageText: {
        flex: 1,
        fontSize: 12,
        fontWeight: "600",
    },

    signupButton: {
        backgroundColor: colors.teal,
        borderRadius: 12,
        flexDirection: "row",
        alignItems: "center",
        justifyContent: "center",
        gap: 10,
        marginTop: 6,
        elevation: 3,
        shadowColor: colors.teal,
        shadowOpacity: 0.35,
        shadowRadius: 10,
        shadowOffset: { width: 0, height: 4 },
    },

    signupButtonText: {
        color: "#FFFFFF",
        fontSize: 15,
        fontWeight: "800",
    },

    footer: {
        flexDirection: "row",
        justifyContent: "center",
        alignItems: "center",
        marginTop: 22,
        flexWrap: "wrap",
    },

    footerText: {
        color: colors.muted,
        fontSize: 13,
    },

    loginText: {
        color: colors.tealDark,
        fontSize: 13,
        fontWeight: "800",
    },

    bottomText: {
        color: colors.muted,
        fontSize: 11,
        marginTop: 20,
        marginBottom: 8,
        textAlign: "center",
    },
});
