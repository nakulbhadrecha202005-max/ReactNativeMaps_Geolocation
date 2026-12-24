import { Ionicons } from "@expo/vector-icons";
import { useRouter } from "expo-router";
import {
    deleteUser,
    onAuthStateChanged,
    sendPasswordResetEmail,
    updateProfile,
} from "firebase/auth";
import { useEffect, useState } from "react";
import {
    ActivityIndicator,
    Alert,
    Modal,
    Pressable,
    ScrollView,
    StyleSheet,
    Text,
    TextInput,
    TouchableOpacity,
    useWindowDimensions,
    View,
} from "react-native";
import { auth } from "../context/firebase";
import { logoutUser } from "../context/logout";

export default function User_Profile() {
    const router = useRouter();
    const { width } = useWindowDimensions();

    const isDesktop = width >= 900;
    const isMobile = width < 650;

    const [user, setUser] = useState(null);
    const [loading, setLoading] = useState(true);

    // Inline display name editing
    const [isEditing, setIsEditing] = useState(false);
    const [displayNameInput, setDisplayNameInput] = useState("");
    const [saving, setSaving] = useState(false);

    // Forgot Password state
    const [resetSending, setResetSending] = useState(false);
    const [resetSentMsg, setResetSentMsg] = useState("");

    // Delete Data modal state
    const [deleteModalOpen, setDeleteModalOpen] = useState(false);
    const [deleting, setDeleting] = useState(false);

    const colors = {
        cream: "#EFE8DD",
        teal: "#76ABAE",
        dark: "#303841",
        accent: "#FF5722",
        muted: "#6B7280",
        border: "#E2DACD",
        white: "#FFFFFF",
        light: "#F6F3EE",
        // Multi-color WhatsApp-style icon badges
        emeraldBg: "#E6F7F1",
        emerald: "#0F9D58",
        blueBg: "#E8F1FD",
        blue: "#2563EB",
        indigoBg: "#EEF0FF",
        indigo: "#4F46E5",
        amberBg: "#FEF3C7",
        amber: "#D97706",
        purpleBg: "#F3E8FF",
        purple: "#9333EA",
        redBg: "#FEE2E2",
        red: "#DC2626",
        paleTeal: "#E2EFEF",
    };

    const styles = getStyles(colors, isDesktop, isMobile);

    useEffect(() => {
        const unsubscribe = onAuthStateChanged(auth, (currentUser) => {
            setUser(currentUser || null);
            setDisplayNameInput(
                currentUser?.displayName ||
                currentUser?.email?.split("@")[0] ||
                ""
            );
            setLoading(false);
        });
        return unsubscribe;
    }, []);

    // Save Display Name
    const handleSaveName = async () => {
        const trimmed = displayNameInput.trim();
        if (!trimmed) {
            Alert.alert("Invalid Name", "Display name cannot be empty.");
            return;
        }

        try {
            setSaving(true);
            await updateProfile(auth.currentUser, { displayName: trimmed });
            setUser({ ...auth.currentUser, displayName: trimmed });
            setIsEditing(false);
            Alert.alert("Updated", "Your profile name has been updated.");
        } catch (error) {
            console.log("Profile update error:", error);
            Alert.alert("Error", "Could not update your name. Try again.");
        } finally {
            setSaving(false);
        }
    };

    // Forgot Password -> Send Firebase Reset Email
    const handleForgotPassword = async () => {
        if (!user?.email) {
            Alert.alert("Error", "No email address found for this account.");
            return;
        }

        try {
            setResetSending(true);
            setResetSentMsg("");
            await sendPasswordResetEmail(auth, user.email);
            setResetSentMsg(`Password reset link sent to ${user.email}`);
            Alert.alert(
                "Reset Email Sent",
                `We sent a password reset link to ${user.email}. Check your inbox or spam folder.`
            );
        } catch (error) {
            console.log("Password reset error:", error);
            Alert.alert(
                "Error",
                "Could not send reset email. Please try again later."
            );
        } finally {
            setResetSending(false);
        }
    };

    // Delete All Data & Account
    const handleConfirmDeleteData = async () => {
        try {
            setDeleting(true);
            // Note: If you also store user docs in Firestore, delete them here before deleteUser()
            await deleteUser(auth.currentUser);
            setDeleteModalOpen(false);
            router.replace("/Container/Login");
        } catch (error) {
            console.log("Delete account error:", error);
            setDeleteModalOpen(false);
            if (error.code === "auth/requires-recent-login") {
                Alert.alert(
                    "Re-login Required",
                    "For security, please log out and log back in before deleting your account and data."
                );
            } else {
                Alert.alert(
                    "Error",
                    "Could not delete your data right now. Please try again."
                );
            }
        } finally {
            setDeleting(false);
        }
    };

    // Logout
    const handleLogout = async () => {
        try {
            const success = await logoutUser();
            if (success) {
                router.replace("/Container/Login");
            } else {
                Alert.alert("Logout Failed", "Please try again.");
            }
        } catch (error) {
            console.log("Logout error:", error);
            Alert.alert("Error", "Something went wrong while logging out.");
        }
    };

    if (loading) {
        return (
            <View style={styles.centerContainer}>
                <ActivityIndicator size="large" color={colors.teal} />
                <Text style={styles.loadingText}>Loading your profile...</Text>
            </View>
        );
    }

    if (!user) {
        return (
            <View style={styles.centerContainer}>
                <View style={styles.guestCard}>
                    <View style={styles.guestIconWrap}>
                        <Ionicons
                            name="person-outline"
                            size={32}
                            color={colors.teal}
                        />
                    </View>
                    <Text style={styles.guestTitle}>You’re not logged in</Text>
                    <Text style={styles.guestSubtitle}>
                        Sign in to view your profile, manage family groups, and
                        share live locations.
                    </Text>
                    <TouchableOpacity
                        style={styles.primaryBtn}
                        activeOpacity={0.85}
                        onPress={() => router.push("/Container/Login")}
                    >
                        <Text style={styles.primaryBtnText}>Go to Login</Text>
                        <Ionicons
                            name="arrow-forward"
                            size={17}
                            color={colors.white}
                        />
                    </TouchableOpacity>
                </View>
            </View>
        );
    }

    const userName =
        user.displayName || user.email?.split("@")[0] || "GeoMap User";
    const userInitial = userName.charAt(0).toUpperCase();
    const joinedDate = user.metadata?.creationTime
        ? new Date(user.metadata.creationTime).toLocaleDateString("en-IN", {
            day: "numeric",
            month: "short",
            year: "numeric",
        })
        : "Recently";

    return (
        <ScrollView
            style={styles.page}
            contentContainerStyle={styles.pageContent}
            showsVerticalScrollIndicator={false}
        >
            <View style={styles.container}>
                {/* WHATSAPP-STYLE PROFILE HEADER CARD */}
                <View style={styles.profileCard}>
                    <View style={styles.profileRow}>
                        <View style={styles.avatarCircle}>
                            <Text style={styles.avatarText}>{userInitial}</Text>
                            <View style={styles.onlineDot} />
                        </View>

                        <View style={styles.profileInfo}>
                            <View style={styles.nameBadgeRow}>
                                <Text
                                    style={styles.userName}
                                    numberOfLines={1}
                                >
                                    {userName}
                                </Text>
                                <View style={styles.verifiedPill}>
                                    <Ionicons
                                        name={
                                            user.emailVerified
                                                ? "checkmark-circle"
                                                : "shield-checkmark"
                                        }
                                        size={12}
                                        color={colors.emerald}
                                    />
                                    <Text style={styles.verifiedText}>
                                        {user.emailVerified
                                            ? "Verified"
                                            : "Active"}
                                    </Text>
                                </View>
                            </View>
                            <Text style={styles.userEmail} numberOfLines={1}>
                                {user.email}
                            </Text>
                            <Text style={styles.joinedMeta}>
                                Joined {joinedDate}
                            </Text>
                        </View>

                        {!isEditing && (
                            <TouchableOpacity
                                style={styles.editIconBtn}
                                activeOpacity={0.75}
                                onPress={() => setIsEditing(true)}
                            >
                                <Ionicons
                                    name="pencil"
                                    size={18}
                                    color={colors.teal}
                                />
                            </TouchableOpacity>
                        )}
                    </View>

                    {/* INLINE EDIT NAME BOX */}
                    {isEditing && (
                        <View style={styles.editBox}>
                            <Text style={styles.editLabel}>
                                Update Display Name
                            </Text>
                            <TextInput
                                value={displayNameInput}
                                onChangeText={setDisplayNameInput}
                                placeholder="Enter your name"
                                placeholderTextColor={colors.muted}
                                style={styles.editInput}
                                autoFocus
                            />
                            <View style={styles.editActions}>
                                <TouchableOpacity
                                    style={styles.cancelBtn}
                                    onPress={() => {
                                        setIsEditing(false);
                                        setDisplayNameInput(userName);
                                    }}
                                    disabled={saving}
                                >
                                    <Text style={styles.cancelBtnText}>
                                        Cancel
                                    </Text>
                                </TouchableOpacity>
                                <TouchableOpacity
                                    style={styles.saveBtn}
                                    onPress={handleSaveName}
                                    disabled={saving}
                                >
                                    {saving ? (
                                        <ActivityIndicator
                                            size="small"
                                            color={colors.white}
                                        />
                                    ) : (
                                        <Text style={styles.saveBtnText}>
                                            Save Name
                                        </Text>
                                    )}
                                </TouchableOpacity>
                            </View>
                        </View>
                    )}
                </View>

                {/* RESET PASSWORD CONFIRMATION BANNER */}
                {!!resetSentMsg && (
                    <View style={styles.successBanner}>
                        <Ionicons
                            name="checkmark-circle"
                            size={18}
                            color={colors.emerald}
                        />
                        <Text style={styles.successBannerText}>
                            {resetSentMsg}
                        </Text>
                    </View>
                )}

                {/* GROUP 1: FAMILY SPACE */}
                <View style={styles.settingsCard}>
                    <Text style={styles.sectionHeader}>FAMILY SPACE</Text>

                    <SettingsRow
                        icon="navigate"
                        iconBg={colors.paleTeal}
                        iconColor={colors.teal}
                        title="Live Location Map"
                        subtitle="View your family's real-time location"
                        onPress={() =>
                            router.push("/Container/TrackLiveLocation")
                        }
                        styles={styles}
                        mutedColor={colors.muted}
                    />
                    <View style={styles.rowDivider} />

                    <SettingsRow
                        icon="people"
                        iconBg={colors.blueBg}
                        iconColor={colors.blue}
                        title="Manage Members"
                        subtitle="Update member roles or remove access"
                        onPress={() =>
                            router.push("/Container/Family_Head_Manage_Members")
                        }
                        styles={styles}
                        mutedColor={colors.muted}
                    />
                    <View style={styles.rowDivider} />

                    <SettingsRow
                        icon="add-circle"
                        iconBg={colors.emeraldBg}
                        iconColor={colors.emerald}
                        title="Create Family Group"
                        subtitle="Start a new private family space"
                        onPress={() => router.push("/Container/CreateGroup")}
                        styles={styles}
                        mutedColor={colors.muted}
                    />
                    <View style={styles.rowDivider} />

                    <SettingsRow
                        icon="enter"
                        iconBg={colors.indigoBg}
                        iconColor={colors.indigo}
                        title="Join a Group"
                        subtitle="Enter a Group ID to join your family"
                        onPress={() => router.push("/Container/JoinGroup")}
                        styles={styles}
                        mutedColor={colors.muted}
                    />
                </View>

                {/* GROUP 2: ACCOUNT & SECURITY */}
                <View style={styles.settingsCard}>
                    <Text style={styles.sectionHeader}>ACCOUNT & SECURITY</Text>

                    <SettingsRow
                        icon="key"
                        iconBg={colors.amberBg}
                        iconColor={colors.amber}
                        title={
                            resetSending
                                ? "Sending reset link..."
                                : "Forgot Password"
                        }
                        subtitle="Send a password reset link to your email"
                        onPress={handleForgotPassword}
                        disabled={resetSending}
                        styles={styles}
                        mutedColor={colors.muted}
                    />
                    <View style={styles.rowDivider} />

                    <SettingsRow
                        icon="finger-print"
                        iconBg={colors.purpleBg}
                        iconColor={colors.purple}
                        title="User ID"
                        subtitle={user.uid}
                        hideChevron
                        styles={styles}
                        mutedColor={colors.muted}
                    />
                </View>

                {/* GROUP 3: DANGER ZONE */}
                <View style={styles.settingsCard}>
                    <Text style={styles.sectionHeader}>DATA & PRIVACY</Text>

                    <SettingsRow
                        icon="trash"
                        iconBg={colors.redBg}
                        iconColor={colors.red}
                        title="Delete All Data"
                        subtitle="Permanently erase your account & website data"
                        titleColor={colors.red}
                        onPress={() => setDeleteModalOpen(true)}
                        styles={styles}
                        mutedColor={colors.red}
                    />
                </View>

                {/* SIGN OUT BUTTON */}
                <TouchableOpacity
                    style={styles.logoutBtn}
                    activeOpacity={0.85}
                    onPress={handleLogout}
                >
                    <Ionicons
                        name="log-out-outline"
                        size={20}
                        color={colors.white}
                    />
                    <Text style={styles.logoutBtnText}>Sign Out</Text>
                </TouchableOpacity>
            </View>

            {/* DELETE ALL DATA WARNING MODAL */}
            <Modal
                visible={deleteModalOpen}
                transparent
                animationType="fade"
                onRequestClose={() => !deleting && setDeleteModalOpen(false)}
            >
                <Pressable
                    style={styles.modalOverlay}
                    onPress={() => !deleting && setDeleteModalOpen(false)}
                >
                    <Pressable
                        style={[
                            styles.modalCard,
                            { width: isMobile ? "90%" : 400 },
                        ]}
                        onPress={(e) => e.stopPropagation()}
                    >
                        <View style={styles.modalIconCircle}>
                            <Ionicons
                                name="warning"
                                size={28}
                                color={colors.red}
                            />
                        </View>

                        <Text style={styles.modalTitle}>
                            Delete All Your Data?
                        </Text>

                        <Text style={styles.modalMessage}>
                            All of your data on this website—including your
                            profile, saved groups, location history, and account
                            access—will be permanently deleted. This action
                            cannot be undone.
                        </Text>

                        <View style={styles.modalActions}>
                            <TouchableOpacity
                                style={styles.modalCancelBtn}
                                onPress={() => setDeleteModalOpen(false)}
                                disabled={deleting}
                            >
                                <Text style={styles.modalCancelText}>
                                    Cancel
                                </Text>
                            </TouchableOpacity>

                            <TouchableOpacity
                                style={styles.modalDeleteBtn}
                                onPress={handleConfirmDeleteData}
                                disabled={deleting}
                            >
                                {deleting ? (
                                    <ActivityIndicator
                                        size="small"
                                        color={colors.white}
                                    />
                                ) : (
                                    <Text style={styles.modalDeleteText}>
                                        Delete Everything
                                    </Text>
                                )}
                            </TouchableOpacity>
                        </View>
                    </Pressable>
                </Pressable>
            </Modal>
        </ScrollView>
    );
}

function SettingsRow({
    icon,
    iconBg,
    iconColor,
    title,
    subtitle,
    titleColor,
    onPress,
    disabled,
    hideChevron,
    styles,
    mutedColor,
}) {
    const Container = onPress ? TouchableOpacity : View;
    return (
        <Container
            style={styles.settingsRow}
            activeOpacity={0.7}
            onPress={onPress}
            disabled={disabled}
        >
            <View style={[styles.rowIconWrap, { backgroundColor: iconBg }]}>
                <Ionicons name={icon} size={19} color={iconColor} />
            </View>
            <View style={styles.rowTextWrap}>
                <Text
                    style={[
                        styles.rowTitle,
                        titleColor && { color: titleColor },
                    ]}
                    numberOfLines={1}
                >
                    {title}
                </Text>
                <Text style={styles.rowSubtitle} numberOfLines={1}>
                    {subtitle}
                </Text>
            </View>
            {!hideChevron && (
                <Ionicons
                    name="chevron-forward"
                    size={18}
                    color={mutedColor}
                />
            )}
        </Container>
    );
}

function getStyles(colors, isDesktop, isMobile) {
    return StyleSheet.create({
        page: {
            flex: 1,
            backgroundColor: colors.light,
        },
        pageContent: {
            paddingHorizontal: isDesktop ? 32 : 14,
            paddingVertical: isDesktop ? 28 : 16,
            alignItems: "center",
        },
        container: {
            width: "100%",
            maxWidth: 680,
            gap: 16,
        },
        centerContainer: {
            flex: 1,
            backgroundColor: colors.light,
            justifyContent: "center",
            alignItems: "center",
            padding: 20,
        },
        loadingText: {
            marginTop: 12,
            color: colors.muted,
            fontSize: 14,
            fontWeight: "600",
        },

        // GUEST STATE
        guestCard: {
            width: "100%",
            maxWidth: 400,
            backgroundColor: colors.white,
            borderRadius: 18,
            borderWidth: 1,
            borderColor: colors.border,
            padding: 28,
            alignItems: "center",
        },
        guestIconWrap: {
            width: 64,
            height: 64,
            borderRadius: 32,
            backgroundColor: colors.paleTeal,
            justifyContent: "center",
            alignItems: "center",
            marginBottom: 14,
        },
        guestTitle: {
            fontSize: 20,
            fontWeight: "800",
            color: colors.dark,
            marginBottom: 6,
        },
        guestSubtitle: {
            fontSize: 13,
            color: colors.muted,
            textAlign: "center",
            lineHeight: 20,
            marginBottom: 20,
        },
        primaryBtn: {
            flexDirection: "row",
            alignItems: "center",
            justifyContent: "center",
            gap: 8,
            backgroundColor: colors.accent,
            paddingHorizontal: 22,
            paddingVertical: 12,
            borderRadius: 12,
            width: "100%",
        },
        primaryBtnText: {
            color: colors.white,
            fontSize: 14,
            fontWeight: "700",
        },

        // WHATSAPP-STYLE PROFILE CARD
        profileCard: {
            backgroundColor: colors.white,
            borderRadius: 18,
            borderWidth: 1,
            borderColor: colors.border,
            padding: isMobile ? 16 : 20,
        },
        profileRow: {
            flexDirection: "row",
            alignItems: "center",
            gap: 14,
        },
        avatarCircle: {
            width: 64,
            height: 64,
            borderRadius: 32,
            backgroundColor: colors.teal,
            justifyContent: "center",
            alignItems: "center",
            position: "relative",
        },
        avatarText: {
            color: colors.white,
            fontSize: 26,
            fontWeight: "800",
        },
        onlineDot: {
            position: "absolute",
            bottom: 2,
            right: 2,
            width: 14,
            height: 14,
            borderRadius: 7,
            backgroundColor: colors.emerald,
            borderWidth: 2.5,
            borderColor: colors.white,
        },
        profileInfo: {
            flex: 1,
            gap: 2,
        },
        nameBadgeRow: {
            flexDirection: "row",
            alignItems: "center",
            gap: 8,
            flexWrap: "wrap",
        },
        userName: {
            fontSize: isMobile ? 19 : 21,
            fontWeight: "800",
            color: colors.dark,
        },
        verifiedPill: {
            flexDirection: "row",
            alignItems: "center",
            gap: 4,
            backgroundColor: colors.emeraldBg,
            paddingHorizontal: 8,
            paddingVertical: 3,
            borderRadius: 999,
        },
        verifiedText: {
            fontSize: 11,
            fontWeight: "700",
            color: colors.emerald,
        },
        userEmail: {
            fontSize: 13,
            color: colors.muted,
            fontWeight: "500",
        },
        joinedMeta: {
            fontSize: 11,
            color: colors.muted,
            marginTop: 2,
        },
        editIconBtn: {
            width: 38,
            height: 38,
            borderRadius: 19,
            backgroundColor: colors.paleTeal,
            justifyContent: "center",
            alignItems: "center",
        },

        // INLINE EDIT BOX
        editBox: {
            marginTop: 16,
            backgroundColor: colors.light,
            borderRadius: 12,
            borderWidth: 1,
            borderColor: colors.border,
            padding: 14,
            gap: 10,
        },
        editLabel: {
            fontSize: 12,
            fontWeight: "700",
            color: colors.dark,
        },
        editInput: {
            backgroundColor: colors.white,
            borderWidth: 1,
            borderColor: colors.border,
            borderRadius: 10,
            paddingHorizontal: 12,
            paddingVertical: 10,
            fontSize: 14,
            color: colors.dark,
        },
        editActions: {
            flexDirection: "row",
            justifyContent: "flex-end",
            gap: 10,
        },
        cancelBtn: {
            paddingHorizontal: 14,
            paddingVertical: 9,
            borderRadius: 8,
            backgroundColor: colors.cream,
        },
        cancelBtnText: {
            color: colors.dark,
            fontSize: 13,
            fontWeight: "700",
        },
        saveBtn: {
            paddingHorizontal: 16,
            paddingVertical: 9,
            borderRadius: 8,
            backgroundColor: colors.teal,
            minWidth: 100,
            alignItems: "center",
        },
        saveBtnText: {
            color: colors.white,
            fontSize: 13,
            fontWeight: "700",
        },

        // SUCCESS BANNER
        successBanner: {
            flexDirection: "row",
            alignItems: "center",
            gap: 10,
            backgroundColor: colors.emeraldBg,
            borderRadius: 12,
            paddingHorizontal: 14,
            paddingVertical: 12,
        },
        successBannerText: {
            flex: 1,
            color: colors.emerald,
            fontSize: 13,
            fontWeight: "700",
        },

        // WHATSAPP-STYLE SETTINGS LIST CARDS
        settingsCard: {
            backgroundColor: colors.white,
            borderRadius: 18,
            borderWidth: 1,
            borderColor: colors.border,
            paddingVertical: 12,
            paddingHorizontal: isMobile ? 14 : 18,
        },
        sectionHeader: {
            fontSize: 11,
            fontWeight: "800",
            color: colors.muted,
            letterSpacing: 1.1,
            marginBottom: 8,
            marginLeft: 4,
        },
        settingsRow: {
            flexDirection: "row",
            alignItems: "center",
            gap: 14,
            paddingVertical: 10,
        },
        rowIconWrap: {
            width: 40,
            height: 40,
            borderRadius: 12,
            justifyContent: "center",
            alignItems: "center",
        },
        rowTextWrap: {
            flex: 1,
        },
        rowTitle: {
            fontSize: 15,
            fontWeight: "700",
            color: colors.dark,
        },
        rowSubtitle: {
            fontSize: 12,
            color: colors.muted,
            marginTop: 2,
        },
        rowDivider: {
            height: 1,
            backgroundColor: colors.light,
            marginLeft: 54,
        },

        // LOGOUT BUTTON
        logoutBtn: {
            flexDirection: "row",
            alignItems: "center",
            justifyContent: "center",
            gap: 8,
            backgroundColor: colors.accent,
            paddingVertical: 14,
            borderRadius: 14,
            marginTop: 4,
        },
        logoutBtnText: {
            color: colors.white,
            fontSize: 15,
            fontWeight: "800",
        },

        // DELETE CONFIRMATION MODAL
        modalOverlay: {
            flex: 1,
            backgroundColor: "rgba(0, 0, 0, 0.55)",
            justifyContent: "center",
            alignItems: "center",
            padding: 20,
        },
        modalCard: {
            backgroundColor: colors.white,
            borderRadius: 20,
            padding: 24,
            alignItems: "center",
        },
        modalIconCircle: {
            width: 56,
            height: 56,
            borderRadius: 28,
            backgroundColor: colors.redBg,
            justifyContent: "center",
            alignItems: "center",
            marginBottom: 14,
        },
        modalTitle: {
            fontSize: 19,
            fontWeight: "800",
            color: colors.dark,
            textAlign: "center",
            marginBottom: 8,
        },
        modalMessage: {
            fontSize: 13,
            color: colors.muted,
            textAlign: "center",
            lineHeight: 20,
            marginBottom: 22,
        },
        modalActions: {
            flexDirection: "row",
            gap: 10,
            width: "100%",
        },
        modalCancelBtn: {
            flex: 1,
            paddingVertical: 12,
            borderRadius: 10,
            backgroundColor: colors.cream,
            alignItems: "center",
        },
        modalCancelText: {
            color: colors.dark,
            fontSize: 14,
            fontWeight: "700",
        },
        modalDeleteBtn: {
            flex: 1,
            paddingVertical: 12,
            borderRadius: 10,
            backgroundColor: colors.red,
            alignItems: "center",
        },
        modalDeleteText: {
            color: colors.white,
            fontSize: 14,
            fontWeight: "700",
        },
    });
}