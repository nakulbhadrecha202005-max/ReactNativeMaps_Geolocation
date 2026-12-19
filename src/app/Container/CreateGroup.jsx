
import React, { useEffect, useState } from "react";

import {
    ActivityIndicator,
    Image,
    KeyboardAvoidingView,
    Platform,
    Pressable,
    ScrollView,
    StyleSheet,
    Text,
    TextInput,
    View,
    useWindowDimensions,
    Alert,
} from "react-native";
import { TouchableOpacity } from "react-native";
import * as Clipboard from "expo-clipboard";


import { Ionicons } from "@expo/vector-icons";
import { useRouter } from "expo-router";

import { auth, db } from "../context/firebase";
import AuthGuard from "./AuthGuard";

import {
    collection,
    doc,
    getDocs,
    query,
    serverTimestamp,
    where,
    writeBatch,
} from "firebase/firestore";

const COLORS = {
    cream: "#EFE8DD",
    teal: "#76ABAE",
    charcoal: "#303841",
    coral: "#D98268",
    muted: "#747B80",
    border: "#D8D0C4",
    white: "#FFFFFF",
    light: "#F8F6F1",
};

export default function CreateGroup() {
    const router = useRouter();
    const { width } = useWindowDimensions();

    const isMobile = width < 600;
    const isTablet = width >= 600 && width < 950;

    const styles = getStyles(isMobile, isTablet);

    const [groupName, setGroupName] = useState("");
    const [groups, setGroups] = useState([]);
    const [selectedGroup, setSelectedGroup] = useState(null);

    const [loading, setLoading] = useState(false);
    const [groupsLoading, setGroupsLoading] = useState(true);

    const [error, setError] = useState("");
    const [groupsError, setGroupsError] = useState("");

    // --------------------------------
    // FETCH ALL GROUPS CREATED BY USER
    // --------------------------------

    const fetchMyGroups = async () => {
        const user = auth.currentUser;

        if (!user) {
            setGroups([]);
            setGroupsLoading(false);
            return;
        }

        try {
            setGroupsLoading(true);
            setGroupsError("");

            const groupsQuery = query(
                collection(db, "groups"),
                where("headUid", "==", user.uid)
            );

            const snapshot = await getDocs(groupsQuery);

            const myGroups = snapshot.docs.map((item) => ({
                id: item.id,
                ...item.data(),
            }));

            // Most recently created groups first.
            myGroups.sort((a, b) => {
                const dateA = a.createdAt?.seconds || 0;
                const dateB = b.createdAt?.seconds || 0;

                return dateB - dateA;
            });

            setGroups(myGroups);

            // Keep the currently selected group if it still exists.
            setSelectedGroup((previous) => {
                if (!previous) return null;

                return (
                    myGroups.find((group) => group.id === previous.id) || null
                );
            });
        } catch (err) {
            console.log("Fetch groups error:", err);

            setGroupsError(
                "Unable to load your family groups. Please try again."
            );
        } finally {
            setGroupsLoading(false);
        }
    };

    useEffect(() => {
        fetchMyGroups();
    }, []);

    // --------------------------------
    // CREATE NEW FAMILY GROUP
    // --------------------------------

    const handleCreateGroup = async () => {
        setError("");

        const name = groupName.trim();

        if (!name) {
            setError("Please enter your family name.");
            return;
        }

        if (name.length < 3) {
            setError("Family name must contain at least 3 characters.");
            return;
        }

        const user = auth.currentUser;

        if (!user) {
            setError("Please login before creating a family group.");
            router.replace("/Container/Login");
            return;
        }

        try {
            setLoading(true);

            const groupRef = doc(collection(db, "groups"));
            const groupId = groupRef.id;

            const memberRef = doc(
                db,
                "groups",
                groupId,
                "members",
                user.uid
            );

            const headName =
                user.displayName ||
                user.email?.split("@")[0] ||
                "Group Head";

            const batch = writeBatch(db);

            // Main group document.
            batch.set(groupRef, {
                groupId,
                groupName: name,
                headUid: user.uid,
                headName,
                headEmail: user.email || "",
                memberCount: 1,
                createdAt: serverTimestamp(),
                updatedAt: serverTimestamp(),
            });

            // First member is the Group Head.
            batch.set(memberRef, {
                uid: user.uid,
                name: headName,
                email: user.email || "",
                photoURL: user.photoURL || "",
                role: "Group Head",
                joinedAt: serverTimestamp(),
            });

            await batch.commit();

            const newGroup = {
                id: groupId,
                groupId,
                groupName: name,
                headUid: user.uid,
                headName,
                headEmail: user.email || "",
                memberCount: 1,
            };

            // Show the new group immediately.
            setGroups((previous) => [
                newGroup,
                ...previous,
            ]);

            setSelectedGroup(newGroup);
            setGroupName("");
            setError("");
        } catch (err) {
            console.log("Create group error:", err);

            if (
                err.code === "permission-denied" ||
                err.code === "firestore/permission-denied"
            ) {
                setError(
                    "Permission denied. Please check your Firestore security rules."
                );
            } else {
                setError(
                    "Unable to create your family group. Please try again."
                );
            }
        } finally {
            setLoading(false);
        }
    };

    // --------------------------------
    // SCREEN UI
    // --------------------------------

    return (
        <AuthGuard>
            <KeyboardAvoidingView
                style={styles.screen}
                behavior={
                    Platform.OS === "ios" ? "padding" : undefined
                }
            >
                <ScrollView
                    style={styles.scroll}
                    contentContainerStyle={styles.scrollContent}
                    keyboardShouldPersistTaps="handled"
                    showsVerticalScrollIndicator={false}
                >
                    <View style={styles.page}>

                        {/* HEADER */}

                        {/* <View style={styles.header}>
                            <Text style={styles.logo}>geomap.</Text>

                            <View style={styles.headerRight}>
                                <View style={styles.onlineDot} />
                                <Text style={styles.headerText}>
                                    YOUR FAMILY SPACE
                                </Text>
                            </View>
                        </View> */}

                        {/* MAIN SPLIT LAYOUT */}

                        <View style={styles.main}>

                            {/* LEFT SIDE */}

                            <View style={styles.visualPanel}>
                                <View>
                                    <Text style={styles.visualLabel}>
                                        YOUR PEOPLE. YOUR SPACE.
                                    </Text>

                                    <Text style={styles.heroTitle}>
                                        Together,{"\n"}even when{"\n"}apart.
                                    </Text>

                                    <Text style={styles.heroDescription}>
                                        A private space for the people who
                                        matter most. Keep your family
                                        connected in everyday life.
                                    </Text>
                                </View>

                                <Image
                                    source={{
                                        uri: "https://images.unsplash.com/photo-1600210492486-724fe5c67fb0?w=1000&q=85",
                                    }}
                                    style={styles.heroImage}
                                    resizeMode="cover"
                                />

                                <Text style={styles.visualBottomText}>
                                    Connection begins at home.
                                </Text>
                            </View>

                            {/* RIGHT SIDE */}

                            <View style={styles.formPanel}>
                                <Text style={styles.sectionLabel}>
                                    GET STARTED
                                </Text>

                                <Text style={styles.formTitle}>
                                    Create your{"\n"}family group.
                                </Text>

                                <Text style={styles.formDescription}>
                                    Give your family space a name.
                                    You can invite members once it is created.
                                </Text>

                                <View style={styles.form}>
                                    <Text style={styles.inputLabel}>
                                        Family name
                                    </Text>

                                    <View style={styles.inputWrapper}>
                                        <TextInput
                                            style={styles.input}
                                            placeholder="e.g. Sharma Family"
                                            placeholderTextColor="#A6A39D"
                                            value={groupName}
                                            onChangeText={(value) => {
                                                setGroupName(value);

                                                if (error) {
                                                    setError("");
                                                }
                                            }}
                                            maxLength={50}
                                            autoCapitalize="words"
                                            autoCorrect={false}
                                            editable={!loading}
                                            returnKeyType="done"
                                            onSubmitEditing={handleCreateGroup}
                                        />

                                        {groupName.length > 0 && (
                                            <Pressable
                                                onPress={() => setGroupName("")}
                                                hitSlop={10}
                                            >
                                                <Ionicons
                                                    name="close-circle"
                                                    size={19}
                                                    color={COLORS.muted}
                                                />
                                            </Pressable>
                                        )}
                                    </View>

                                    <Text style={styles.inputHint}>
                                        Choose a name your family will recognise.
                                    </Text>

                                    {!!error && (
                                        <View style={styles.errorBox}>
                                            <Ionicons
                                                name="alert-circle-outline"
                                                size={18}
                                                color={COLORS.coral}
                                            />

                                            <Text style={styles.errorText}>
                                                {error}
                                            </Text>
                                        </View>
                                    )}

                                    <Pressable
                                        onPress={handleCreateGroup}
                                        disabled={loading}
                                        style={({ pressed }) => [
                                            styles.createButton,
                                            loading && styles.disabledButton,
                                            pressed && !loading && styles.pressedButton,
                                        ]}
                                    >
                                        {loading ? (
                                            <ActivityIndicator color={COLORS.white} />
                                        ) : (
                                            <>
                                                <Text style={styles.buttonText}>
                                                    Create family group
                                                </Text>

                                                <Ionicons
                                                    name="arrow-forward"
                                                    size={18}
                                                    color={COLORS.white}
                                                />
                                            </>
                                        )}
                                    </Pressable>

                                    <View style={styles.privacyNote}>
                                        <Ionicons
                                            name="lock-closed-outline"
                                            size={14}
                                            color={COLORS.muted}
                                        />

                                        <Text style={styles.privacyText}>
                                            Your family space is managed by you.
                                        </Text>
                                    </View>
                                </View>
                            </View>
                        </View>

                        {/* MY FAMILY GROUPS */}

                        <View style={styles.groupsSection}>

                            <View style={styles.groupsHeading}>
                                <View>
                                    <Text style={styles.sectionLabel}>
                                        YOUR ACCOUNT
                                    </Text>

                                    <Text style={styles.groupsTitle}>
                                        Your family groups
                                    </Text>

                                    <Text style={styles.groupsDescription}>
                                        All the family spaces you have created
                                        are available here.
                                    </Text>
                                </View>

                                <Pressable
                                    onPress={fetchMyGroups}
                                    disabled={groupsLoading}
                                    style={styles.refreshButton}
                                >
                                    <Ionicons
                                        name="refresh-outline"
                                        size={18}
                                        color={COLORS.dark}
                                    />

                                    {!isMobile && (
                                        <Text style={styles.refreshText}>
                                            Refresh
                                        </Text>
                                    )}
                                </Pressable>
                            </View>

                            {groupsLoading ? (
                                <View style={styles.loadingGroups}>
                                    <ActivityIndicator
                                        color={COLORS.teal}
                                        size="small"
                                    />

                                    <Text style={styles.loadingText}>
                                        Loading your family groups...
                                    </Text>
                                </View>
                            ) : groupsError ? (
                                <View style={styles.emptyState}>
                                    <Text style={styles.emptyText}>
                                        {groupsError}
                                    </Text>

                                    <Pressable onPress={fetchMyGroups}>
                                        <Text style={styles.retryText}>
                                            Try again
                                        </Text>
                                    </Pressable>
                                </View>
                            ) : groups.length === 0 ? (
                                <View style={styles.emptyState}>
                                    <Ionicons
                                        name="people-outline"
                                        size={25}
                                        color={COLORS.muted}
                                    />

                                    <Text style={styles.emptyTitle}>
                                        No family groups yet
                                    </Text>

                                    <Text style={styles.emptyText}>
                                        Create your first family group above.
                                        It will appear here automatically.
                                    </Text>
                                </View>
                            ) : (
                                <View style={styles.groupsLayout}>

                                    {/* GROUP LIST */}

                                    <View style={styles.groupList}>
                                        {groups.map((group, index) => {
                                            const isSelected =
                                                selectedGroup?.id === group.id;

                                            return (
                                                <Pressable
                                                    key={group.id}
                                                    onPress={() => setSelectedGroup(group)}
                                                    style={[
                                                        styles.groupRow,
                                                        isSelected && styles.selectedGroupRow,
                                                        index !== groups.length - 1 &&
                                                        styles.groupRowBorder,
                                                    ]}
                                                >
                                                    <View style={styles.groupRowContent}>
                                                        <View
                                                            style={[
                                                                styles.groupInitial,
                                                                isSelected && styles.selectedInitial,
                                                            ]}
                                                        >
                                                            <Text
                                                                style={[
                                                                    styles.groupInitialText,
                                                                    isSelected &&
                                                                    styles.selectedInitialText,
                                                                ]}
                                                            >
                                                                {(group.groupName || "F")
                                                                    .charAt(0)
                                                                    .toUpperCase()}
                                                            </Text>
                                                        </View>

                                                        <View style={styles.groupInfo}>
                                                            <Text
                                                                style={styles.groupName}
                                                                numberOfLines={1}
                                                            >
                                                                {group.groupName}
                                                            </Text>

                                                            <Text style={styles.groupMeta}>
                                                                {group.memberCount || 1} member(s)
                                                                {"  ·  "}
                                                                Group Head
                                                            </Text>
                                                        </View>
                                                    </View>

                                                    <Ionicons
                                                        name={
                                                            isSelected
                                                                ? "checkmark-circle"
                                                                : "chevron-forward"
                                                        }
                                                        size={20}
                                                        color={
                                                            isSelected
                                                                ? COLORS.teal
                                                                : COLORS.muted
                                                        }
                                                    />
                                                </Pressable>
                                            );
                                        })}
                                    </View>

                                    {/* SELECTED GROUP DETAILS */}

                                    {selectedGroup && (
                                        <View style={styles.detailsPanel}>
                                            <Text style={styles.detailsLabel}>
                                                SELECTED FAMILY
                                            </Text>

                                            <Text style={styles.detailsTitle}>
                                                {selectedGroup.groupName}
                                            </Text>

                                            <View style={styles.detailsDivider} />

                                            <Text style={styles.idLabel}>
                                                YOUR FAMILY GROUP ID
                                            </Text>

                                            <View style={styles.idBox}>
                                                <Text selectable style={[styles.idText, { color: "#feffffff", backgroundColor: "transparent" }]}>
                                                    {selectedGroup.groupId || selectedGroup.id}
                                                </Text>

                                                <TouchableOpacity
                                                    style={styles.copyButton}
                                                    onPress={async () => {
                                                        await Clipboard.setStringAsync(
                                                            selectedGroup.groupId || selectedGroup.id
                                                        );
                                                        Alert.alert("Copied", "Group ID copied to clipboard!");
                                                    }}
                                                >
                                                    <Ionicons name="copy-outline" size={19} color="#315C5B" />
                                                </TouchableOpacity>
                                            </View>
                                            <Text style={styles.idHint}>
                                                This is your unique family group code.
                                                Select the code to copy it and share
                                                it with your family members.
                                            </Text>

                                            <View style={styles.detailsFooter}>
                                                <Ionicons
                                                    name="shield-checkmark-outline"
                                                    size={16}
                                                    color={COLORS.teal}
                                                />

                                                <Text style={styles.detailsFooterText}>
                                                    Only your selected group's details
                                                    are shown here.
                                                </Text>
                                            </View>
                                        </View>
                                    )}
                                </View>
                            )}
                        </View>

                        {/* FOOTER */}

                        <View style={styles.footer}>
                            <Text style={styles.footerText}>
                                geomap. — A more connected everyday.
                            </Text>

                            <Text style={styles.footerText}>
                                FAMILY · CONNECTION · CARE
                            </Text>
                        </View>

                    </View>
                </ScrollView>
            </KeyboardAvoidingView>
        </AuthGuard>
    );
}

// --------------------------------
// RESPONSIVE STYLES
// --------------------------------

function getStyles(isMobile, isTablet) {
    const pagePadding = isMobile
        ? 19
        : isTablet
            ? 30
            : 55;

    return StyleSheet.create({
        screen: {
            flex: 1,
            backgroundColor: COLORS.cream,
        },
        idBox: {
            flexDirection: "row",
            alignItems: "center",
            justifyContent: "space-between",
            backgroundColor: "#F3EEE5",
            borderWidth: 1,
            borderColor: "#D8D0C4",
            borderRadius: 10,
            paddingHorizontal: 14,
            paddingVertical: 12,
        },

        idText: {
            color: "#eaf1f1ff",
            fontSize: 15,
            fontWeight: "600",
            flex: 1,
        },

        copyButton: {
            padding: 8,
            backgroundColor: "#E5DED2",
            borderRadius: 8,
            marginLeft: 10,
        },
        scroll: {
            flex: 1,
        },

        scrollContent: {
            flexGrow: 1,
        },

        page: {
            width: "100%",
            maxWidth: 1500,
            alignSelf: "center",
            paddingHorizontal: pagePadding,
        },

        // HEADER

        header: {
            minHeight: isMobile ? 62 : 78,
            borderBottomWidth: 1,
            borderBottomColor: COLORS.border,
            flexDirection: "row",
            justifyContent: "space-between",
            alignItems: "center",
        },

        logo: {
            color: COLORS.charcoal,
            fontSize: isMobile ? 24 : 28,
            fontWeight: "700",
            letterSpacing: -1.5,
        },

        headerRight: {
            flexDirection: "row",
            alignItems: "center",
            gap: 8,
        },

        onlineDot: {
            width: 7,
            height: 7,
            borderRadius: 10,
            backgroundColor: COLORS.teal,
        },

        headerText: {
            color: COLORS.muted,
            fontSize: isMobile ? 9 : 10,
            letterSpacing: 1,
            fontWeight: "600",
        },

        // MAIN LAYOUT

        main: {
            flexDirection: isMobile ? "column" : "row",
            gap: isMobile ? 25 : isTablet ? 25 : 55,
            paddingVertical: isMobile ? 23 : 45,
            alignItems: "stretch",
        },

        // VISUAL PANEL

        visualPanel: {
            flex: isMobile ? 0 : 1.05,
            minWidth: 0,
            backgroundColor: COLORS.charcoal,
            padding: isMobile ? 21 : isTablet ? 25 : 38,
            borderRadius: 3,
            justifyContent: "space-between",
        },

        visualLabel: {
            color: COLORS.teal,
            fontSize: 10,
            letterSpacing: 1.5,
            fontWeight: "700",
            marginBottom: 18,
        },

        heroTitle: {
            color: COLORS.cream,
            fontSize: isMobile ? 32 : isTablet ? 37 : 51,
            lineHeight: isMobile ? 38 : isTablet ? 45 : 59,
            letterSpacing: -1.7,
            fontWeight: "600",
        },

        heroDescription: {
            color: "#D0D2D0",
            fontSize: isMobile ? 13 : 15,
            lineHeight: isMobile ? 21 : 25,
            marginTop: 13,
            maxWidth: 360,
            marginBottom: isMobile ? 19 : 28,
        },

        heroImage: {
            width: "100%",
            height: isMobile ? 150 : isTablet ? 210 : 310,
            borderRadius: 3,
            backgroundColor: "#454C52",
        },

        visualBottomText: {
            color: "#D0D2D0",
            fontSize: 11,
            marginTop: 18,
        },

        // FORM PANEL

        formPanel: {
            flex: isMobile ? 0 : 0.95,
            minWidth: 0,
            justifyContent: "center",
            paddingHorizontal: isMobile ? 1 : isTablet ? 8 : 25,
            paddingVertical: isMobile ? 8 : 20,
        },

        sectionLabel: {
            color: COLORS.muted,
            fontSize: 10,
            fontWeight: "700",
            letterSpacing: 1.5,
            marginBottom: 13,
        },

        formTitle: {
            color: COLORS.charcoal,
            fontSize: isMobile ? 34 : isTablet ? 39 : 49,
            lineHeight: isMobile ? 41 : isTablet ? 47 : 57,
            letterSpacing: -1.7,
            fontWeight: "600",
        },

        formDescription: {
            color: COLORS.muted,
            fontSize: isMobile ? 13 : 14,
            lineHeight: 23,
            marginTop: 12,
            maxWidth: 380,
        },

        form: {
            marginTop: isMobile ? 25 : 34,
            width: "100%",
            maxWidth: 460,
        },

        inputLabel: {
            color: COLORS.charcoal,
            fontSize: 13,
            fontWeight: "600",
            marginBottom: 10,
        },

        inputWrapper: {
            minHeight: isMobile ? 51 : 56,
            backgroundColor: COLORS.white,
            borderWidth: 1,
            borderColor: COLORS.border,
            borderRadius: 4,
            flexDirection: "row",
            alignItems: "center",
            paddingHorizontal: 14,
        },

        input: {
            flex: 1,
            height: isMobile ? 49 : 54,
            color: COLORS.charcoal,
            fontSize: isMobile ? 14 : 15,
            outlineStyle: "none",
        },

        inputHint: {
            color: COLORS.muted,
            fontSize: 11,
            lineHeight: 17,
            marginTop: 9,
        },

        createButton: {
            minHeight: isMobile ? 51 : 56,
            backgroundColor: COLORS.charcoal,
            marginTop: 23,
            borderRadius: 4,
            paddingHorizontal: 18,
            flexDirection: "row",
            alignItems: "center",
            justifyContent: "center",
            gap: 12,
        },

        buttonText: {
            color: COLORS.white,
            fontSize: 14,
            fontWeight: "600",
        },

        disabledButton: {
            opacity: 0.6,
        },

        pressedButton: {
            opacity: 0.8,
        },

        privacyNote: {
            flexDirection: "row",
            alignItems: "center",
            justifyContent: "center",
            gap: 7,
            marginTop: 19,
        },

        privacyText: {
            color: COLORS.muted,
            fontSize: 11,
        },

        errorBox: {
            flexDirection: "row",
            alignItems: "center",
            gap: 8,
            backgroundColor: "#F8E7DF",
            borderWidth: 1,
            borderColor: "#E8C3B4",
            borderRadius: 4,
            padding: 11,
            marginTop: 15,
        },

        errorText: {
            flex: 1,
            color: "#984E39",
            fontSize: 12,
            lineHeight: 18,
        },

        // FAMILY GROUPS SECTION

        groupsSection: {
            paddingTop: isMobile ? 23 : 35,
            paddingBottom: isMobile ? 30 : 45,
            borderTopWidth: 1,
            borderTopColor: COLORS.border,
        },

        groupsHeading: {
            flexDirection: "row",
            alignItems: "center",
            justifyContent: "space-between",
            gap: 12,
            marginBottom: 24,
        },

        groupsTitle: {
            color: COLORS.charcoal,
            fontSize: isMobile ? 25 : 31,
            fontWeight: "600",
            letterSpacing: -0.8,
        },

        groupsDescription: {
            color: COLORS.muted,
            fontSize: 12,
            lineHeight: 19,
            marginTop: 6,
        },

        refreshButton: {
            minHeight: 40,
            minWidth: 40,
            paddingHorizontal: 11,
            borderWidth: 1,
            borderColor: COLORS.border,
            borderRadius: 4,
            flexDirection: "row",
            alignItems: "center",
            justifyContent: "center",
            gap: 7,
        },

        refreshText: {
            color: COLORS.charcoal,
            fontSize: 12,
        },

        loadingGroups: {
            minHeight: 100,
            justifyContent: "center",
            alignItems: "center",
            gap: 12,
        },

        loadingText: {
            color: COLORS.muted,
            fontSize: 12,
        },

        emptyState: {
            minHeight: 135,
            backgroundColor: COLORS.light,
            borderWidth: 1,
            borderColor: COLORS.border,
            justifyContent: "center",
            alignItems: "center",
            padding: 20,
            gap: 9,
        },

        emptyTitle: {
            color: COLORS.charcoal,
            fontSize: 15,
            fontWeight: "600",
        },

        emptyText: {
            color: COLORS.muted,
            fontSize: 12,
            lineHeight: 19,
            textAlign: "center",
        },

        retryText: {
            color: COLORS.charcoal,
            fontSize: 12,
            fontWeight: "600",
            textDecorationLine: "underline",
            marginTop: 4,
        },

        // GROUP LIST + DETAILS

        groupsLayout: {
            flexDirection: isMobile ? "column" : "row",
            alignItems: "stretch",
            gap: isMobile ? 20 : 28,
        },

        groupList: {
            flex: isMobile ? 0 : 1,
            minWidth: 0,
            borderTopWidth: 1,
            borderTopColor: COLORS.border,
        },

        groupRow: {
            minHeight: 78,
            flexDirection: "row",
            alignItems: "center",
            justifyContent: "space-between",
            paddingHorizontal: 10,
            paddingVertical: 12,
            borderLeftWidth: 3,
            borderLeftColor: "transparent",
            gap: 12,
        },

        selectedGroupRow: {
            backgroundColor: "#E8E8DF",
            borderLeftColor: COLORS.teal,
        },

        groupRowBorder: {
            borderBottomWidth: 1,
            borderBottomColor: COLORS.border,
        },

        groupRowContent: {
            flex: 1,
            minWidth: 0,
            flexDirection: "row",
            alignItems: "center",
            gap: 13,
        },

        groupInitial: {
            width: 39,
            height: 39,
            borderRadius: 20,
            backgroundColor: "#E1DBD0",
            justifyContent: "center",
            alignItems: "center",
        },

        selectedInitial: {
            backgroundColor: COLORS.teal,
        },

        groupInitialText: {
            color: COLORS.charcoal,
            fontSize: 16,
            fontWeight: "600",
        },

        selectedInitialText: {
            color: COLORS.white,
        },

        groupInfo: {
            flex: 1,
            minWidth: 0,
        },

        groupName: {
            color: COLORS.charcoal,
            fontSize: 14,
            fontWeight: "600",
        },

        groupMeta: {
            color: COLORS.muted,
            fontSize: 10,
            marginTop: 5,
        },

        detailsPanel: {
            flex: isMobile ? 0 : 0.85,
            minWidth: 0,
            backgroundColor: COLORS.charcoal,
            borderRadius: 4,
            padding: isMobile ? 19 : 25,
            justifyContent: "center",
        },

        detailsLabel: {
            color: COLORS.teal,
            fontSize: 10,
            fontWeight: "700",
            letterSpacing: 1.4,
        },

        detailsTitle: {
            color: COLORS.white,
            fontSize: isMobile ? 22 : 26,
            fontWeight: "600",
            marginTop: 11,
        },

        detailsDivider: {
            height: 1,
            backgroundColor: "#505961",
            marginVertical: 20,
        },

        idLabel: {
            color: "#C4C9C8",
            fontSize: 10,
            fontWeight: "600",
            letterSpacing: 1,
            marginBottom: 10,
        },

        idBox: {
            backgroundColor: COLORS.white,
            borderRadius: 3,
            paddingHorizontal: 12,
            paddingVertical: 15,
        },

        idText: {
            color: COLORS.charcoal,
            fontSize: isMobile ? 13 : 15,
            fontWeight: "700",
        },

        idHint: {
            color: "#D0D2D0",
            fontSize: 11,
            lineHeight: 18,
            marginTop: 12,
        },

        detailsFooter: {
            flexDirection: "row",
            alignItems: "center",
            gap: 8,
            marginTop: 20,
        },

        detailsFooterText: {
            flex: 1,
            color: "#D0D2D0",
            fontSize: 10,
            lineHeight: 16,
        },

        // FOOTER

        footer: {
            minHeight: isMobile ? 60 : 70,
            borderTopWidth: 1,
            borderTopColor: COLORS.border,
            flexDirection: "row",
            alignItems: "center",
            justifyContent: "space-between",
            flexWrap: "wrap",
            gap: 8,
            paddingVertical: 13,
        },

        footerText: {
            color: COLORS.muted,
            fontSize: isMobile ? 9 : 10,
            letterSpacing: 0.3,
        },

        //copied to clipboard icone
        idBox: {
            flexDirection: "row",
            alignItems: "center",
            justifyContent: "space-between",
        },
    });
}
