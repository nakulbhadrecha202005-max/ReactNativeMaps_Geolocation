import React, { useState, useEffect } from "react";
import {
    View,
    Text,
    TextInput,
    TouchableOpacity,
    StyleSheet,
    ActivityIndicator,
    Alert,
    Image,
    FlatList,
    ScrollView,
    useWindowDimensions,
} from "react-native";
import { Feather, Ionicons } from "@expo/vector-icons";
import {
    doc,
    getDoc,
    collection,
    getDocs,
    runTransaction,
    increment,
    serverTimestamp,
} from "firebase/firestore";
import { auth, db } from "../context/firebase";

const PALETTE = {
    canvas: "#E6DFD1",
    containerBg: "#EFE9DC",
    containerBorder: "#DDD3C2",
    surface: "#F6F1E7",
    surfaceAlt: "#E5DDD0",
    inputBg: "#FAF7F2",
    border: "#D8CEBD",
    ink: "#23201C",
    inkMuted: "#655F56",
    accent: "#C96442",
    accentSoft: "#EEDAD1",
    badgeBg: "#E2D9C9",
    error: "#B84237",
};

export default function JoinGroup({ onJoined }) {
    const [secretKey, setSecretKey] = useState("");
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState("");

    // Merged Family_Member_seeGroups state
    const [group, setGroup] = useState(null);
    const [members, setMembers] = useState([]);
    const [groupLoading, setGroupLoading] = useState(true);

    const { width } = useWindowDimensions();
    const isMobile = width < 600;
    const isSideBySide = width >= 860;


    // Firebase Group Document ID   
    const groupId = secretKey;

    useEffect(() => {
        fetchGroupData();
    }, []);

    const fetchGroupData = async (targetGroupId) => {
        try {
            const id = targetGroupId?.trim();
            if (!id) {
                setError("Please enter a valid group ID.");
                return;
            }
            setGroupLoading(true);

            // STEP 1: Fetch Group Details
            const groupRef = doc(db, "groups", groupId);
            const groupSnap = await getDoc(groupRef);

            if (groupSnap.exists()) {
                setGroup({
                    id: groupSnap.id,
                    ...groupSnap.data(),
                });
            }

            // STEP 2: Fetch Group Members
            const membersRef = collection(db, "groups", groupId, "members");
            const membersSnap = await getDocs(membersRef);

            // STEP 3: Fetch Each Member Profile
            const membersList = await Promise.all(
                membersSnap.docs.map(async (memberDoc) => {
                    const uid = memberDoc.id;

                    const userRef = doc(db, "users", uid);
                    const userSnap = await getDoc(userRef);

                    return {
                        id: uid,
                        ...memberDoc.data(),
                        ...(userSnap.exists() ? userSnap.data() : {}),
                    };
                })
            );

            setMembers(membersList);
        } catch (err) {
            console.log("Firebase Error:", err.message);
        } finally {
            setGroupLoading(false);
        }
    };

    const handleJoinGroup = async () => {
        setError("");

        const user = auth.currentUser;

        if (!user) {
            setError("Please login before joining a family group.");
            return;
        }

        const invitationId = secretKey.trim();

        if (!invitationId) {
            setError("Please enter your invitation key.");
            return;
        }

        try {
            setLoading(true);

            const targetGroupId = secretKey.trim();
            const groupRef = doc(db, "groups", targetGroupId);

            await runTransaction(db, async (transaction) => {
                const groupSnap = await transaction.get(groupRef);

                if (!groupSnap.exists()) {
                    throw new Error("Invalid Group ID. Group document not found.");
                }

                const groupData = groupSnap.data();

                const memberRef = doc(
                    db,
                    "groups",
                    targetGroupId,
                    "members",
                    user.uid
                );

                const memberSnap = await transaction.get(memberRef);

                if (memberSnap.exists()) {
                    throw new Error("You have already joined this group.");
                }

                if (groupData.headUid === user.uid) {
                    throw new Error("You are already the Group Head.");
                }

                transaction.set(memberRef, {
                    uid: user.uid,
                    name:
                        user.displayName ||
                        user.email?.split("@")[0] ||
                        "Family Member",
                    email: user.email || "",
                    photoURL: user.photoURL || "",
                    role: "Member",
                    joinedAt: serverTimestamp(),
                });

                transaction.update(groupRef, {
                    memberCount: increment(1),
                    updatedAt: serverTimestamp(),
                });
            });

            setSecretKey("");
            fetchGroupData();

            Alert.alert(
                "Successfully Joined!",
                "You are now a member of the family group.",
                [
                    {
                        text: "Continue",
                        onPress: () => {
                            if (onJoined) {
                                onJoined();
                            }
                        },
                    },
                ]
            );
        } catch (err) {
            console.log("JOIN GROUP ERROR:", err);
            console.log("ERROR CODE:", err.code);
            console.log("ERROR MESSAGE:", err.message);

            setError(
                err.code === "permission-denied"
                    ? "Permission denied. Check your Firestore security rules."
                    : err.message || "Unable to join group."
            );
        } finally {
            setLoading(false);
        }
    };

    const renderMemberItem = ({ item }) => (
        <View style={styles.memberCard}>
            {item.photoURL ? (
                <Image source={{ uri: item.photoURL }} style={styles.avatar} />
            ) : (
                <View style={styles.avatarPlaceholder}>
                    <Text style={styles.avatarInitial}>
                        {item.name?.charAt(0)?.toUpperCase() || "?"}
                    </Text>
                </View>
            )}

            <View style={styles.memberInfo}>
                <Text style={styles.memberName} numberOfLines={1}>
                    {item.name || "Unknown"}
                </Text>

                <View style={styles.subRow}>
                    <Feather name="mail" size={13} color={PALETTE.inkMuted} />
                    <Text style={styles.memberEmail} numberOfLines={1}>
                        {item.email}
                    </Text>
                </View>

                <View style={styles.roleBadge}>
                    <Text style={styles.roleText}>{item.role || "Member"}</Text>
                </View>
            </View>
        </View>
    );

    return (
        <ScrollView
            style={styles.outer}
            contentContainerStyle={styles.outerContent}
            showsVerticalScrollIndicator={false}
        >
            <View
                style={[
                    styles.shell,
                    isSideBySide ? styles.shellRow : styles.shellColumn,
                ]}
            >
                {/* LEFT COLUMN: INSERT SECRET KEY */}
                <View
                    style={[
                        styles.joinCard,
                        isSideBySide ? styles.leftPane : styles.fullPane,
                        { padding: isMobile ? 20 : 26 },
                    ]}
                >
                    <View style={styles.iconContainer}>
                        <Ionicons
                            name="people-outline"
                            size={24}
                            color={PALETTE.accent}
                        />
                    </View>

                    <Text style={styles.eyebrow}>JOIN YOUR FAMILY</Text>

                    <Text style={styles.joinTitle}>Enter your invitation key</Text>

                    <Text style={styles.description}>
                        Ask your Family Group Head for the secret invitation key
                        to join their private group.
                    </Text>

                    <Text style={styles.label}>INVITATION / SECRET KEY</Text>

                    <View style={styles.inputContainer}>
                        <Feather name="key" size={17} color={PALETTE.inkMuted} />

                        <TextInput
                            value={secretKey}
                            onChangeText={(value) => {
                                setSecretKey(value);
                                setError("");
                            }}
                            placeholder="Enter your secret key"
                            placeholderTextColor="#8B847A"
                            autoCapitalize="none"
                            autoCorrect={false}
                            style={styles.input}
                            editable={!loading}
                        />
                    </View>

                    {error ? <Text style={styles.errorText}>{error}</Text> : null}

                    <TouchableOpacity
                        style={[styles.button, loading && styles.disabledButton]}
                        onPress={handleJoinGroup}
                        disabled={loading}
                        activeOpacity={0.82}
                    >
                        {loading ? (
                            <ActivityIndicator color={PALETTE.surface} />
                        ) : (
                            <>
                                <Text style={styles.buttonText}>
                                    Join Family Group
                                </Text>
                                <Feather
                                    name="arrow-right"
                                    size={17}
                                    color={PALETTE.surface}
                                />
                            </>
                        )}
                    </TouchableOpacity>

                    <View style={styles.infoContainer}>
                        <Feather
                            name="shield"
                            size={15}
                            color={PALETTE.accent}
                        />
                        <Text style={styles.infoText}>
                            You will join as a Family Member. Your Group Head
                            manages the group.
                        </Text>
                    </View>
                </View>

                {/* RIGHT COLUMN: DISPLAY GROUP + MEMBERS */}
                <View
                    style={[

                        isSideBySide ? styles.rightPane : styles.fullPane,
                    ]}
                >
                    {groupLoading ? (
                        <View style={styles.loaderCard}>
                            <ActivityIndicator
                                size="large"
                                color={PALETTE.accent}
                            />
                            <Text style={styles.loadingText}>
                                Loading group...
                            </Text>
                        </View>
                    ) : (
                        <>
                            {group && (
                                <View style={styles.groupCard}>
                                    <View style={styles.groupHeaderRow}>
                                        <View style={styles.groupIconBadge}>
                                            <Feather
                                                name="users"
                                                size={17}
                                                color={PALETTE.accent}
                                            />
                                        </View>
                                        <Text style={styles.groupEyebrow}>
                                            FAMILY CIRCLE
                                        </Text>
                                    </View>

                                    <Text style={styles.groupTitle}>
                                        {group.groupName}
                                    </Text>

                                    <View style={styles.divider} />

                                    <View style={styles.metaRow}>
                                        <Feather
                                            name="award"
                                            size={15}
                                            color={PALETTE.inkMuted}
                                        />
                                        <Text style={styles.metaLabel}>
                                            Group Head
                                        </Text>
                                        <Text style={styles.metaValue}>
                                            {group.headName}
                                        </Text>
                                    </View>

                                    <View style={styles.metaRow}>
                                        <Feather
                                            name="mail"
                                            size={15}
                                            color={PALETTE.inkMuted}
                                        />
                                        <Text style={styles.metaLabel}>
                                            Email
                                        </Text>
                                        <Text
                                            style={styles.metaValue}
                                            numberOfLines={1}
                                        >
                                            {group.headEmail}
                                        </Text>
                                    </View>

                                    <View style={styles.metaRow}>
                                        <Feather
                                            name="user-check"
                                            size={15}
                                            color={PALETTE.inkMuted}
                                        />
                                        <Text style={styles.metaLabel}>
                                            Members
                                        </Text>
                                        <Text style={styles.metaValue}>
                                            {group.memberCount === "Member" && (
                                                <Text>{group.memberCount}</Text>
                                            )}
                                        </Text>
                                    </View>
                                </View>
                            )}

                            <View style={styles.sectionHeader} >
                                <Text style={styles.heading}>
                                    Family Members
                                </Text>
                                <View style={styles.countPill}>
                                    <Text style={styles.countText}>
                                        {members.length}
                                    </Text>
                                </View>
                            </View>

                            <FlatList
                                data={members}
                                keyExtractor={(item) => item.id}
                                renderItem={renderMemberItem}
                                scrollEnabled={false}
                                contentContainerStyle={styles.listContent}
                                ListEmptyComponent={
                                    <View style={styles.emptyCard}>
                                        <Feather
                                            name="inbox"
                                            size={17}
                                            color={PALETTE.inkMuted}
                                        />
                                        <Text style={styles.emptyText}>
                                            No members found.
                                        </Text>
                                    </View>
                                }
                            />
                        </>
                    )}
                </View>
            </View>
        </ScrollView>
    );
}

const styles = StyleSheet.create({
    outer: {
        flex: 1,
        backgroundColor: PALETTE.canvas,
    },

    outerContent: {
        paddingVertical: 28,
        paddingHorizontal: 16,
    },

    shell: {
        width: "100%",
        maxWidth: 1040,
        alignSelf: "center",
        gap: 20,
    },

    shellRow: {
        flexDirection: "row",
        alignItems: "flex-start",
    },

    shellColumn: {
        flexDirection: "column",
    },

    leftPane: {
        flex: 1,
        minWidth: 300,
    },

    rightPane: {
        flex: 1.25,
        minWidth: 340,
    },

    fullPane: {
        width: "100%",
    },

    joinCard: {
        backgroundColor: PALETTE.containerBg,
        borderWidth: 1,
        borderColor: PALETTE.containerBorder,
        borderRadius: 20,
    },

    iconContainer: {
        width: 48,
        height: 48,
        borderRadius: 12,
        backgroundColor: PALETTE.accentSoft,
        borderWidth: 1,
        borderColor: "#DFBBAE",
        alignItems: "center",
        justifyContent: "center",
        marginBottom: 18,
    },

    eyebrow: {
        color: PALETTE.accent,
        fontSize: 11,
        fontWeight: "700",
        letterSpacing: 1.3,
        marginBottom: 6,
    },

    joinTitle: {
        color: PALETTE.ink,
        fontSize: 22,
        fontWeight: "600",
        letterSpacing: -0.3,
    },

    description: {
        color: PALETTE.inkMuted,
        fontSize: 13.5,
        lineHeight: 20,
        marginTop: 8,
        marginBottom: 22,
    },

    label: {
        color: PALETTE.inkMuted,
        fontSize: 10.5,
        fontWeight: "700",
        letterSpacing: 1,
        marginBottom: 8,
    },

    inputContainer: {
        minHeight: 48,
        flexDirection: "row",
        alignItems: "center",
        gap: 10,
        borderWidth: 1,
        borderColor: PALETTE.border,
        borderRadius: 11,
        paddingHorizontal: 13,
        backgroundColor: PALETTE.inputBg,
    },

    input: {
        flex: 1,
        color: PALETTE.ink,
        fontSize: 14,
        paddingVertical: 11,
        outlineStyle: "none",
    },

    errorText: {
        color: PALETTE.error,
        fontSize: 12.5,
        marginTop: 10,
        fontWeight: "500",
    },

    button: {
        minHeight: 48,
        backgroundColor: PALETTE.accent,
        borderRadius: 11,
        marginTop: 18,
        flexDirection: "row",
        alignItems: "center",
        justifyContent: "center",
        gap: 10,
    },

    disabledButton: {
        opacity: 0.6,
    },

    buttonText: {
        color: PALETTE.surface,
        fontSize: 13.5,
        fontWeight: "600",
    },

    infoContainer: {
        flexDirection: "row",
        alignItems: "flex-start",
        gap: 9,
        marginTop: 18,
    },

    infoText: {
        flex: 1,
        color: PALETTE.inkMuted,
        fontSize: 12,
        lineHeight: 17,
    },

    groupSectionContainer: {
        backgroundColor: PALETTE.containerBg,
        borderWidth: 1,
        borderColor: PALETTE.containerBorder,
        borderRadius: 20,
        padding: 18,
    },

    loaderCard: {
        backgroundColor: PALETTE.surface,
        borderColor: PALETTE.border,
        borderWidth: 1,
        borderRadius: 16,
        paddingVertical: 24,
        paddingHorizontal: 32,
        alignItems: "center",
        gap: 12,
    },

    loadingText: {
        color: PALETTE.inkMuted,
        fontSize: 14,
        fontWeight: "500",
    },

    groupCard: {
        backgroundColor: PALETTE.surface,
        padding: 20,
        borderRadius: 16,
        marginBottom: 18,
        borderWidth: 1,
        borderColor: PALETTE.border,
    },

    groupHeaderRow: {
        flexDirection: "row",
        alignItems: "center",
        gap: 8,
        marginBottom: 10,
    },

    groupIconBadge: {
        width: 32,
        height: 32,
        borderRadius: 10,
        backgroundColor: PALETTE.accentSoft,
        alignItems: "center",
        justifyContent: "center",
    },

    groupEyebrow: {
        fontSize: 11,
        fontWeight: "600",
        letterSpacing: 1.1,
        color: PALETTE.accent,
    },

    groupTitle: {
        fontSize: 21,
        fontWeight: "600",
        color: PALETTE.ink,
        letterSpacing: -0.3,
    },

    divider: {
        height: 1,
        backgroundColor: PALETTE.border,
        marginVertical: 14,
    },

    metaRow: {
        flexDirection: "row",
        alignItems: "center",
        gap: 8,
        paddingVertical: 5,
    },

    metaLabel: {
        fontSize: 13,
        color: PALETTE.inkMuted,
        minWidth: 86,
    },

    metaValue: {
        flex: 1,
        fontSize: 13.5,
        fontWeight: "500",
        color: PALETTE.ink,
    },

    sectionHeader: {
        flexDirection: "row",
        alignItems: "center",
        justifyContent: "space-between",
        marginBottom: 12,
    },

    heading: {
        fontSize: 16,
        fontWeight: "600",
        color: PALETTE.ink,
        letterSpacing: -0.2,
    },

    countPill: {
        backgroundColor: PALETTE.badgeBg,
        paddingHorizontal: 10,
        paddingVertical: 3,
        borderRadius: 999,
    },

    countText: {
        fontSize: 12,
        fontWeight: "600",
        color: PALETTE.inkMuted,
    },

    listContent: {
        paddingBottom: 6,
    },

    memberCard: {
        flexDirection: "row",
        alignItems: "center",
        backgroundColor: PALETTE.surface,
        padding: 14,
        borderRadius: 15,
        marginBottom: 10,
        gap: 14,
        borderWidth: 1,
        borderColor: PALETTE.border,
    },

    avatar: {
        width: 46,
        height: 46,
        borderRadius: 23,
        borderWidth: 1,
        borderColor: PALETTE.border,
    },

    avatarPlaceholder: {
        width: 46,
        height: 46,
        borderRadius: 23,
        backgroundColor: PALETTE.accentSoft,
        borderWidth: 1,
        borderColor: "#DFBBAE",
        justifyContent: "center",
        alignItems: "center",
    },

    avatarInitial: {
        fontSize: 17,
        fontWeight: "600",
        color: PALETTE.accent,
    },

    memberInfo: {
        flex: 1,
        gap: 4,
    },

    memberName: {
        fontSize: 15,
        fontWeight: "600",
        color: PALETTE.ink,
    },

    subRow: {
        flexDirection: "row",
        alignItems: "center",
        gap: 6,
    },

    memberEmail: {
        flex: 1,
        fontSize: 13,
        color: PALETTE.inkMuted,
    },

    roleBadge: {
        alignSelf: "flex-start",
        marginTop: 4,
        backgroundColor: PALETTE.surfaceAlt,
        paddingHorizontal: 9,
        paddingVertical: 3,
        borderRadius: 8,
    },

    roleText: {
        fontSize: 11.5,
        fontWeight: "500",
        color: PALETTE.inkMuted,
    },

    emptyCard: {
        backgroundColor: PALETTE.surface,
        borderColor: PALETTE.border,
        borderWidth: 1,
        borderRadius: 15,
        padding: 22,
        alignItems: "center",
        justifyContent: "center",
        flexDirection: "row",
        gap: 8,
    },

    emptyText: {
        fontSize: 14,
        color: PALETTE.inkMuted,
    },
});