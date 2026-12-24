import { Feather, Ionicons } from "@expo/vector-icons";
import { useRouter } from "expo-router";
import { onAuthStateChanged } from "firebase/auth";
import {
    collection,
    collectionGroup,
    doc,
    getDoc,
    getDocs,
    increment,
    query,
    runTransaction,
    serverTimestamp,
    setDoc,
    updateDoc,
    where,
} from "firebase/firestore";
import { useCallback, useEffect, useState } from "react";
import {
    ActivityIndicator,
    Alert,
    Image,
    Modal,
    Platform,
    ScrollView,
    StyleSheet,
    Text,
    TextInput,
    TouchableOpacity,
    View,
    useWindowDimensions,
} from "react-native";
import { auth, db } from "../context/firebase";

const PALETTE = {
    accent: "#FF5722", // Primary action, Head badge, active highlights
    dark: "#303841", // Header bars, primary ink, strong structure
    teal: "#76ABAE", // Geo-map accents, email/metadata, secondary pills
    canvas: "#EFE8DD", // Warm parchment background
    surface: "#F7F3EC",
    surfaceTint: "rgba(118, 171, 174, 0.14)",
    accentTint: "rgba(255, 87, 34, 0.11)",
    darkTint: "rgba(48, 56, 65, 0.06)",
    border: "rgba(48, 56, 65, 0.14)",
    tealBorder: "rgba(118, 171, 174, 0.45)",
    mutedInk: "rgba(48, 56, 65, 0.68)",
    overlay: "rgba(48, 56, 65, 0.56)",
};

const ROLE_OPTIONS = ["Member", "Co-Admin", "Guardian"];

export default function JoinGroup({ onJoined }) {
    const router = useRouter();
    const [currentUser, setCurrentUser] = useState(null);
    const [authLoading, setAuthLoading] = useState(true);

    // Join by secret key
    const [secretKey, setSecretKey] = useState("");
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState("");
    const [feedback, setFeedback] = useState(null);

    // Groups & members
    const [joinedGroups, setJoinedGroups] = useState([]);
    const [groupsLoading, setGroupsLoading] = useState(true);
    const [groupsError, setGroupsError] = useState("");
    const [collapsedGroupIds, setCollapsedGroupIds] = useState({});

    // Leave modal
    const [leavingGroupId, setLeavingGroupId] = useState(null);
    const [confirmLeaveGroup, setConfirmLeaveGroup] = useState(null);

    // WhatsApp-style icon-triggered Edit Group Name
    const [editingGroupId, setEditingGroupId] = useState(null);
    const [draftGroupName, setDraftGroupName] = useState("");
    const [savingGroupName, setSavingGroupName] = useState(false);

    // Head-only: Add member by email modal
    const [addMemberGroup, setAddMemberGroup] = useState(null);
    const [newMemberEmail, setNewMemberEmail] = useState("");
    const [addingMember, setAddingMember] = useState(false);

    // Head-only: Role picker modal
    const [roleTarget, setRoleTarget] = useState(null); // { groupId, member }
    const [updatingRole, setUpdatingRole] = useState(false);

    const { width } = useWindowDimensions();
    const isMobile = width < 600;
    const isSideBySide = width >= 860;

    const fetchJoinedGroups = useCallback(async (uid) => {
        const targetUid = uid || auth.currentUser?.uid;
        if (!targetUid) {
            setJoinedGroups([]);
            setGroupsLoading(false);
            return;
        }

        try {
            setGroupsLoading(true);
            setGroupsError("");

            const groupMap = new Map();

            try {
                const membershipQuery = query(
                    collectionGroup(db, "members"),
                    where("uid", "==", targetUid)
                );
                const membershipSnap = await getDocs(membershipQuery);

                membershipSnap.docs.forEach((memberDoc) => {
                    const groupRef = memberDoc.ref.parent.parent;
                    if (groupRef && !groupMap.has(groupRef.id)) {
                        groupMap.set(groupRef.id, {
                            groupRef,
                            myMembership: memberDoc.data(),
                        });
                    }
                });
            } catch (queryErr) {
                const userSnap = await getDoc(doc(db, "users", targetUid));
                const userData = userSnap.exists() ? userSnap.data() : {};
                const fallbackIds = Array.from(
                    new Set([
                        ...(Array.isArray(userData.joinedGroupIds)
                            ? userData.joinedGroupIds
                            : []),
                        ...(userData.familyId ? [userData.familyId] : []),
                    ])
                );

                for (const groupId of fallbackIds) {
                    const groupRef = doc(db, "groups", groupId);
                    const memberSnap = await getDoc(
                        doc(db, "groups", groupId, "members", targetUid)
                    );
                    groupMap.set(groupId, {
                        groupRef,
                        myMembership: memberSnap.exists()
                            ? memberSnap.data()
                            : { role: "Member" },
                    });
                }

                if (
                    groupMap.size === 0 &&
                    queryErr.code === "failed-precondition"
                ) {
                    throw queryErr;
                }
            }

            const headQuery = query(
                collection(db, "groups"),
                where("headUid", "==", targetUid)
            );
            const headSnap = await getDocs(headQuery);
            headSnap.docs.forEach((headDoc) => {
                if (!groupMap.has(headDoc.id)) {
                    groupMap.set(headDoc.id, {
                        groupRef: headDoc.ref,
                        myMembership: { role: "Head" },
                    });
                }
            });

            const loadedGroups = await Promise.all(
                Array.from(groupMap.values()).map(
                    async ({ groupRef, myMembership }) => {
                        const groupSnap = await getDoc(groupRef);
                        if (!groupSnap.exists()) return null;

                        const membersSnap = await getDocs(
                            collection(db, "groups", groupRef.id, "members")
                        );

                        const membersList = await Promise.all(
                            membersSnap.docs.map(async (memberDoc) => {
                                const memberData = memberDoc.data();
                                const memberUid =
                                    memberData?.uid || memberDoc.id;
                                let userData = {};

                                try {
                                    const userSnap = await getDoc(
                                        doc(db, "users", memberUid)
                                    );
                                    if (userSnap.exists()) {
                                        userData = userSnap.data();
                                    }
                                } catch {
                                    // Keep member doc data if profile is restricted.
                                }

                                return {
                                    id: memberDoc.id,
                                    uid: memberUid,
                                    name:
                                        memberData.name ||
                                        userData.name ||
                                        "Family Member",
                                    email:
                                        memberData.email ||
                                        userData.email ||
                                        "",
                                    photoURL:
                                        memberData.photoURL ||
                                        userData.photoURL ||
                                        "",
                                    role: memberData.role || "Member",
                                    joinedAt: memberData.joinedAt || null,
                                };
                            })
                        );

                        return {
                            id: groupSnap.id,
                            ...groupSnap.data(),
                            myRole:
                                groupSnap.data()?.headUid === targetUid
                                    ? "Head"
                                    : myMembership?.role || "Member",
                            joinedAtSeconds:
                                myMembership?.joinedAt?.seconds ||
                                groupSnap.data()?.createdAt?.seconds ||
                                0,
                            members: membersList,
                        };
                    }
                )
            );

            setJoinedGroups(
                loadedGroups
                    .filter(Boolean)
                    .sort((a, b) => b.joinedAtSeconds - a.joinedAtSeconds)
            );
        } catch (err) {
            console.log("Fetch joined groups error:", err);
            setGroupsError(
                err.code === "permission-denied"
                    ? "Permission denied while loading your groups."
                    : err.code === "failed-precondition"
                        ? "Firestore collectionGroup index is required for members(uid)."
                        : "Unable to load your family groups. Please try again."
            );
        } finally {
            setGroupsLoading(false);
        }
    }, []);

    useEffect(() => {
        const unsubscribe = onAuthStateChanged(auth, (user) => {
            setCurrentUser(user || null);
            setAuthLoading(false);

            if (user) {
                fetchJoinedGroups(user.uid);
            } else {
                setJoinedGroups([]);
                setGroupsLoading(false);
            }
        });

        return unsubscribe;
    }, [fetchJoinedGroups]);

    const handleJoinGroup = async () => {
        setError("");
        setFeedback(null);

        const user = auth.currentUser || currentUser;
        if (!user) {
            setError("Please login before joining a family group.");
            return;
        }

        const targetGroupId = secretKey.trim();
        if (!targetGroupId) {
            setError("Please enter your invitation key.");
            return;
        }

        try {
            setLoading(true);
            const groupRef = doc(db, "groups", targetGroupId);

            await runTransaction(db, async (transaction) => {
                const groupSnap = await transaction.get(groupRef);
                if (!groupSnap.exists()) {
                    throw new Error(
                        "Invalid Group ID. Group document not found."
                    );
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
            await fetchJoinedGroups(user.uid);
            setFeedback({
                type: "success",
                text: "You joined the family circle.",
            });

            if (Platform.OS !== "web") {
                Alert.alert(
                    "Successfully Joined!",
                    "You are now a member of the family group.",
                    [{ text: "Continue", onPress: () => onJoined?.() }]
                );
            } else {
                onJoined?.();
            }
        } catch (err) {
            setError(
                err.code === "permission-denied"
                    ? "Permission denied. Check Firestore security rules."
                    : err.message || "Unable to join group."
            );
        } finally {
            setLoading(false);
        }
    };

    // Head-only: Save edited group name (triggered by pencil icon)
    const handleSaveGroupName = async (groupId) => {
        const trimmed = draftGroupName.trim();
        if (!trimmed) {
            setEditingGroupId(null);
            return;
        }

        try {
            setSavingGroupName(true);
            await updateDoc(doc(db, "groups", groupId), {
                groupName: trimmed,
                updatedAt: serverTimestamp(),
            });

            setJoinedGroups((prev) =>
                prev.map((g) =>
                    g.id === groupId ? { ...g, groupName: trimmed } : g
                )
            );
            setEditingGroupId(null);
            setFeedback({ type: "success", text: "Group name updated." });
        } catch (err) {
            setFeedback({
                type: "error",
                text: err.message || "Could not update group name.",
            });
        } finally {
            setSavingGroupName(false);
        }
    };

    // Head-only: Add member by email
    const handleAddMemberByEmail = async () => {
        if (!addMemberGroup) return;
        const email = newMemberEmail.trim().toLowerCase();
        if (!email || !email.includes("@")) {
            setFeedback({ type: "error", text: "Enter a valid email address." });
            return;
        }

        try {
            setAddingMember(true);
            // Lookup existing user by email to match uid/name/photoURL
            const userQuery = query(
                collection(db, "users"),
                where("email", "==", email)
            );
            const userSnap = await getDocs(userQuery);

            const foundDoc = userSnap.docs[0];
            const foundData = foundDoc ? foundDoc.data() : {};
            const memberUid = foundDoc
                ? foundDoc.id
                : email.replace(/[^a-z0-9]/g, "_");
            const fallbackName = email.split("@")[0];

            const memberRef = doc(
                db,
                "groups",
                addMemberGroup.id,
                "members",
                memberUid
            );

            await setDoc(memberRef, {
                email,
                joinedAt: serverTimestamp(),
                name: foundData.name || fallbackName,
                photoURL: foundData.photoURL || "",
                role: "Member",
                uid: memberUid,
            });

            await updateDoc(doc(db, "groups", addMemberGroup.id), {
                memberCount: increment(1),
                updatedAt: serverTimestamp(),
            });

            setNewMemberEmail("");
            setAddMemberGroup(null);
            await fetchJoinedGroups(currentUser?.uid);
            setFeedback({
                type: "success",
                text: `${email} added to ${addMemberGroup.groupName || "group"}.`,
            });
        } catch (err) {
            setFeedback({
                type: "error",
                text: err.message || "Unable to add member.",
            });
        } finally {
            setAddingMember(false);
        }
    };

    // Head-only: Update member role (Member <-> Co-Admin / Guardian)
    const handleUpdateMemberRole = async (newRole) => {
        if (!roleTarget) return;
        const { groupId, member } = roleTarget;

        try {
            setUpdatingRole(true);
            await updateDoc(
                doc(db, "groups", groupId, "members", member.id),
                { role: newRole }
            );

            setJoinedGroups((prev) =>
                prev.map((g) => {
                    if (g.id !== groupId) return g;
                    return {
                        ...g,
                        members: g.members.map((m) =>
                            m.id === member.id ? { ...m, role: newRole } : m
                        ),
                    };
                })
            );

            setRoleTarget(null);
            setFeedback({
                type: "success",
                text: `${member.name}'s role updated to ${newRole}.`,
            });
        } catch (err) {
            setFeedback({
                type: "error",
                text: err.message || "Could not update role.",
            });
        } finally {
            setUpdatingRole(false);
        }
    };

    const executeLeaveGroup = async (group) => {
        const user = auth.currentUser || currentUser;
        if (!user || !group?.id) return;

        try {
            setLeavingGroupId(group.id);
            setFeedback(null);
            setConfirmLeaveGroup(null);

            const groupRef = doc(db, "groups", group.id);
            const memberRef = doc(
                db,
                "groups",
                group.id,
                "members",
                user.uid
            );
            const userRef = doc(db, "users", user.uid);

            await runTransaction(db, async (transaction) => {
                const groupSnap = await transaction.get(groupRef);
                const memberSnap = await transaction.get(memberRef);

                let userSnap = null;
                try {
                    userSnap = await transaction.get(userRef);
                } catch {
                    userSnap = null;
                }

                if (memberSnap.exists()) transaction.delete(memberRef);

                if (groupSnap.exists()) {
                    const currentCount = groupSnap.data()?.memberCount || 0;
                    transaction.update(groupRef, {
                        memberCount: Math.max(0, currentCount - 1),
                        updatedAt: serverTimestamp(),
                    });
                }

                if (
                    userSnap?.exists() &&
                    userSnap.data()?.familyId === group.id
                ) {
                    transaction.update(userRef, { familyId: null });
                }
            });

            setJoinedGroups((prev) => prev.filter((item) => item.id !== group.id));
            setFeedback({
                type: "success",
                text: `You left "${group.groupName || "Family Group"}".`,
            });
        } catch (err) {
            setFeedback({
                type: "error",
                text:
                    err.code === "permission-denied"
                        ? "Permission denied while leaving this group."
                        : err.message || "Unable to leave group.",
            });
        } finally {
            setLeavingGroupId(null);
        }
    };

    const promptLeaveGroup = (group) => {
        if (Platform.OS === "web") {
            setConfirmLeaveGroup(group);
            return;
        }

        Alert.alert(
            "Leave Family Group?",
            `Leave "${group.groupName || "this group"}"?`,
            [
                { text: "Cancel", style: "cancel" },
                {
                    text: "Leave",
                    style: "destructive",
                    onPress: () => executeLeaveGroup(group),
                },
            ]
        );
    };

    const toggleGroupMembers = (groupId) => {
        setCollapsedGroupIds((prev) => ({ ...prev, [groupId]: !prev[groupId] }));
    };

    const renderMemberItem = (group, item, isLast) => {
        const isMemberHead = (item.role || "").toLowerCase() === "head";
        const amIHead = (group.myRole || "").toLowerCase() === "head";
        const canChangeRole = amIHead && !isMemberHead;

        return (
            <View
                key={item.id}
                style={[styles.memberRow, isLast && styles.memberRowLast]}
            >
                {item.photoURL ? (
                    <Image
                        source={{ uri: item.photoURL }}
                        style={styles.avatar}
                    />
                ) : (
                    <View
                        style={[
                            styles.avatarPlaceholder,
                            isMemberHead && styles.avatarHead,
                        ]}
                    >
                        <Text
                            style={[
                                styles.avatarInitial,
                                isMemberHead && styles.avatarHeadText,
                            ]}
                        >
                            {item.name?.charAt(0)?.toUpperCase() || "?"}
                        </Text>
                    </View>
                )}

                <View style={styles.memberInfo}>
                    <Text style={styles.memberName} numberOfLines={1}>
                        {item.name || "Unknown"}
                    </Text>
                    <View style={styles.emailRow}>
                        <Feather
                            name="mail"
                            size={12}
                            color={PALETTE.teal}
                        />
                        <Text style={styles.memberEmail} numberOfLines={1}>
                            {item.email || "No email"}
                        </Text>
                    </View>
                </View>

                <TouchableOpacity
                    disabled={!canChangeRole}
                    onPress={() =>
                        setRoleTarget({ groupId: group.id, member: item })
                    }
                    style={[
                        styles.roleBadge,
                        isMemberHead
                            ? styles.roleHeadBadge
                            : styles.roleMemberBadge,
                    ]}
                    activeOpacity={0.75}
                >
                    <Text
                        style={[
                            styles.roleText,
                            isMemberHead
                                ? styles.roleHeadText
                                : styles.roleMemberText,
                        ]}
                    >
                        {item.role || "Member"}
                    </Text>
                    {canChangeRole && (
                        <Feather
                            name="chevron-down"
                            size={11}
                            color={PALETTE.dark}
                        />
                    )}
                </TouchableOpacity>
            </View>
        );
    };

    if (authLoading) {
        return (
            <View style={styles.centerState}>
                <ActivityIndicator size="large" color={PALETTE.accent} />
                <Text style={styles.loadingText}>Checking session...</Text>
            </View>
        );
    }

    return (
        <ScrollView
            style={styles.outer}
            contentContainerStyle={styles.outerContent}
            showsVerticalScrollIndicator={false}
            keyboardShouldPersistTaps="handled"
        >
            <View
                style={[
                    styles.shell,
                    isSideBySide ? styles.shellRow : styles.shellColumn,
                ]}
            >
                {/* LEFT PANE: JOIN CIRCLE */}
                <View
                    style={[
                        styles.cardShell,
                        isSideBySide ? styles.leftPane : styles.fullPane,
                    ]}
                >
                    <View style={styles.topDarkBar}>
                        <View style={styles.topBarLeft}>
                            <View style={styles.geoPinAvatar}>
                                <Ionicons
                                    name="location-outline"
                                    size={18}
                                    color={PALETTE.canvas}
                                />
                            </View>
                            <View>
                                <Text style={styles.topBarTitle}>
                                    Geo Family
                                </Text>
                                <Text style={styles.topBarSubtitle}>
                                    {joinedGroups.length} active circles
                                </Text>
                            </View>
                        </View>
                    </View>

                    <View
                        style={[
                            styles.joinBody,
                            { padding: isMobile ? 16 : 20 },
                        ]}
                    >
                        <Text style={styles.eyebrow}>JOIN WITH KEY</Text>
                        <Text style={styles.joinTitle}>
                            Connect to a circle
                        </Text>

                        <View style={styles.inputBar}>
                            <Feather
                                name="key"
                                size={15}
                                color={PALETTE.teal}
                            />
                            <TextInput
                                value={secretKey}
                                onChangeText={(val) => {
                                    setSecretKey(val);
                                    setError("");
                                }}
                                placeholder="Paste secret key..."
                                placeholderTextColor={PALETTE.mutedInk}
                                autoCapitalize="none"
                                autoCorrect={false}
                                style={styles.input}
                                editable={!loading}
                            />
                            <TouchableOpacity
                                style={[
                                    styles.sendCircleBtn,
                                    loading && styles.disabledButton,
                                ]}
                                onPress={handleJoinGroup}
                                disabled={loading}
                                activeOpacity={0.85}
                            >
                                {loading ? (
                                    <ActivityIndicator
                                        size="small"
                                        color={PALETTE.canvas}
                                    />
                                ) : (
                                    <Feather
                                        name="arrow-right"
                                        size={17}
                                        color={PALETTE.canvas}
                                    />
                                )}
                            </TouchableOpacity>
                        </View>

                        {error ? (
                            <Text style={styles.errorText}>{error}</Text>
                        ) : null}

                        <View style={styles.hintStrip}>
                            <Feather
                                name="info"
                                size={13}
                                color={PALETTE.teal}
                            />
                            <Text style={styles.hintText}>
                                Heads can add members by email and tap any role
                                pill to update roles.
                            </Text>
                        </View>
                    </View>
                </View>

                {/* RIGHT PANE: WHATSAPP-STYLE CIRCLES & MEMBERS */}
                <View
                    style={[
                        styles.cardShell,
                        isSideBySide ? styles.rightPane : styles.fullPane,
                    ]}
                >
                    <View style={styles.topDarkBar}>
                        <View style={styles.topBarLeft}>
                            <Text style={styles.topBarTitle}>Circles</Text>
                            <View style={styles.countBadge}>
                                <Text style={styles.countBadgeText}>
                                    {joinedGroups.length}
                                </Text>
                            </View>
                        </View>

                        {currentUser ? (
                            <TouchableOpacity
                                onPress={() =>
                                    fetchJoinedGroups(currentUser.uid)
                                }
                                disabled={groupsLoading}
                                style={styles.syncBtn}
                            >
                                <Feather
                                    name="refresh-cw"
                                    size={13}
                                    color={PALETTE.canvas}
                                />
                            </TouchableOpacity>
                        ) : null}
                    </View>

                    <View style={styles.paneBody}>
                        {feedback ? (
                            <View
                                style={[
                                    styles.feedbackBanner,
                                    feedback.type === "error"
                                        ? styles.feedbackError
                                        : styles.feedbackSuccess,
                                ]}
                            >
                                <Text style={styles.feedbackText}>
                                    {feedback.text}
                                </Text>
                            </View>
                        ) : null}

                        {!currentUser ? (
                            <View style={styles.emptyCard}>
                                <Feather
                                    name="lock"
                                    size={20}
                                    color={PALETTE.teal}
                                />
                                <Text style={styles.emptyTitle}>
                                    Sign in to view circles
                                </Text>
                                <TouchableOpacity
                                    style={styles.primaryBtn}
                                    onPress={() =>
                                        router.push("/Container/Login")
                                    }
                                >
                                    <Text style={styles.primaryBtnText}>
                                        Login
                                    </Text>
                                </TouchableOpacity>
                            </View>
                        ) : groupsLoading ? (
                            <View style={styles.emptyCard}>
                                <ActivityIndicator color={PALETTE.accent} />
                                <Text style={styles.loadingText}>
                                    Syncing circles...
                                </Text>
                            </View>
                        ) : groupsError ? (
                            <View style={styles.emptyCard}>
                                <Text style={styles.emptyTitle}>
                                    {groupsError}
                                </Text>
                                <TouchableOpacity
                                    style={styles.primaryBtn}
                                    onPress={() =>
                                        fetchJoinedGroups(currentUser?.uid)
                                    }
                                >
                                    <Text style={styles.primaryBtnText}>
                                        Retry
                                    </Text>
                                </TouchableOpacity>
                            </View>
                        ) : joinedGroups.length === 0 ? (
                            <View style={styles.emptyCard}>
                                <Feather
                                    name="map-pin"
                                    size={22}
                                    color={PALETTE.teal}
                                />
                                <Text style={styles.emptyTitle}>
                                    No circles joined yet
                                </Text>
                            </View>
                        ) : (
                            <View style={styles.groupList}>
                                {joinedGroups.map((group) => {
                                    const isHead =
                                        (group.myRole || "").toLowerCase() ===
                                        "head";
                                    const isCollapsed =
                                        !!collapsedGroupIds[group.id];
                                    const isEditing =
                                        editingGroupId === group.id;
                                    const isLeaving =
                                        leavingGroupId === group.id;

                                    return (
                                        <View
                                            key={group.id}
                                            style={styles.groupCard}
                                        >
                                            <View style={styles.groupHeader}>
                                                <TouchableOpacity
                                                    style={styles.groupMainTap}
                                                    onPress={() =>
                                                        toggleGroupMembers(
                                                            group.id
                                                        )
                                                    }
                                                    activeOpacity={0.8}
                                                >
                                                    <View
                                                        style={[
                                                            styles.groupAvatar,
                                                            isHead &&
                                                            styles.groupAvatarHead,
                                                        ]}
                                                    >
                                                        <Feather
                                                            name="users"
                                                            size={18}
                                                            color={
                                                                PALETTE.canvas
                                                            }
                                                        />
                                                    </View>

                                                    <View
                                                        style={
                                                            styles.groupMetaWrap
                                                        }
                                                    >
                                                        {isEditing ? (
                                                            <View
                                                                style={
                                                                    styles.inlineEditRow
                                                                }
                                                            >
                                                                <TextInput
                                                                    value={
                                                                        draftGroupName
                                                                    }
                                                                    onChangeText={
                                                                        setDraftGroupName
                                                                    }
                                                                    autoFocus
                                                                    style={
                                                                        styles.inlineEditInput
                                                                    }
                                                                />
                                                                <TouchableOpacity
                                                                    disabled={
                                                                        savingGroupName
                                                                    }
                                                                    onPress={() =>
                                                                        handleSaveGroupName(
                                                                            group.id
                                                                        )
                                                                    }
                                                                    style={
                                                                        styles.iconActionBtn
                                                                    }
                                                                >
                                                                    <Feather
                                                                        name="check"
                                                                        size={
                                                                            14
                                                                        }
                                                                        color={
                                                                            PALETTE.canvas
                                                                        }
                                                                    />
                                                                </TouchableOpacity>
                                                                <TouchableOpacity
                                                                    onPress={() =>
                                                                        setEditingGroupId(
                                                                            null
                                                                        )
                                                                    }
                                                                    style={
                                                                        styles.iconGhostBtn
                                                                    }
                                                                >
                                                                    <Feather
                                                                        name="x"
                                                                        size={
                                                                            14
                                                                        }
                                                                        color={
                                                                            PALETTE.dark
                                                                        }
                                                                    />
                                                                </TouchableOpacity>
                                                            </View>
                                                        ) : (
                                                            <View
                                                                style={
                                                                    styles.groupTitleRow
                                                                }
                                                            >
                                                                <Text
                                                                    style={
                                                                        styles.groupTitle
                                                                    }
                                                                    numberOfLines={
                                                                        1
                                                                    }
                                                                >
                                                                    {group.groupName ||
                                                                        "Family Group"}
                                                                </Text>
                                                                {isHead && (
                                                                    <TouchableOpacity
                                                                        onPress={() => {
                                                                            setEditingGroupId(
                                                                                group.id
                                                                            );
                                                                            setDraftGroupName(
                                                                                group.groupName ||
                                                                                ""
                                                                            );
                                                                        }}
                                                                        hitSlop={{
                                                                            top: 8,
                                                                            bottom: 8,
                                                                            left: 8,
                                                                            right: 8,
                                                                        }}
                                                                    >
                                                                        <Feather
                                                                            name="edit-2"
                                                                            size={
                                                                                13
                                                                            }
                                                                            color={
                                                                                PALETTE.teal
                                                                            }
                                                                        />
                                                                    </TouchableOpacity>
                                                                )}
                                                            </View>
                                                        )}

                                                        <Text
                                                            style={
                                                                styles.groupSub
                                                            }
                                                            numberOfLines={1}
                                                        >
                                                            {group.members
                                                                .length}{" "}
                                                            members ·{" "}
                                                            {group.myRole}
                                                        </Text>
                                                    </View>
                                                </TouchableOpacity>

                                                <View
                                                    style={styles.headerIcons}
                                                >
                                                    {isHead && (
                                                        <TouchableOpacity
                                                            style={
                                                                styles.addIconBtn
                                                            }
                                                            onPress={() => {
                                                                setAddMemberGroup(
                                                                    group
                                                                );
                                                                setNewMemberEmail(
                                                                    ""
                                                                );
                                                            }}
                                                        >
                                                            <Feather
                                                                name="user-plus"
                                                                size={14}
                                                                color={
                                                                    PALETTE.canvas
                                                                }
                                                            />
                                                        </TouchableOpacity>
                                                    )}

                                                    <TouchableOpacity
                                                        style={[
                                                            styles.leaveIconBtn,
                                                            isLeaving &&
                                                            styles.disabledButton,
                                                        ]}
                                                        disabled={isLeaving}
                                                        onPress={() =>
                                                            promptLeaveGroup(
                                                                group
                                                            )
                                                        }
                                                    >
                                                        {isLeaving ? (
                                                            <ActivityIndicator
                                                                size="small"
                                                                color={
                                                                    PALETTE.accent
                                                                }
                                                            />
                                                        ) : (
                                                            <Feather
                                                                name="log-out"
                                                                size={14}
                                                                color={
                                                                    PALETTE.accent
                                                                }
                                                            />
                                                        )}
                                                    </TouchableOpacity>

                                                    <TouchableOpacity
                                                        onPress={() =>
                                                            toggleGroupMembers(
                                                                group.id
                                                            )
                                                        }
                                                    >
                                                        <Feather
                                                            name={
                                                                isCollapsed
                                                                    ? "chevron-down"
                                                                    : "chevron-up"
                                                            }
                                                            size={17}
                                                            color={PALETTE.dark}
                                                        />
                                                    </TouchableOpacity>
                                                </View>
                                            </View>

                                            {!isCollapsed && (
                                                <View style={styles.membersList}>
                                                    {group.members.length >
                                                        0 ? (
                                                        group.members.map(
                                                            (m, idx) =>
                                                                renderMemberItem(
                                                                    group,
                                                                    m,
                                                                    idx ===
                                                                    group
                                                                        .members
                                                                        .length -
                                                                    1
                                                                )
                                                        )
                                                    ) : (
                                                        <Text
                                                            style={
                                                                styles.emptyMembersText
                                                            }
                                                        >
                                                            No members yet.
                                                        </Text>
                                                    )}
                                                </View>
                                            )}
                                        </View>
                                    );
                                })}
                            </View>
                        )}
                    </View>
                </View>
            </View>

            {/* ADD MEMBER BY EMAIL MODAL (HEAD ONLY) */}
            <Modal
                visible={!!addMemberGroup}
                transparent
                animationType="fade"
                onRequestClose={() => setAddMemberGroup(null)}
            >
                <View style={styles.modalOverlay}>
                    <View
                        style={[
                            styles.modalCard,
                            { width: isMobile ? "92%" : 380 },
                        ]}
                    >
                        <Text style={styles.modalTitle}>Add Member</Text>
                        <Text style={styles.modalSub}>
                            Enter email for{" "}
                            {addMemberGroup?.groupName || "this circle"}
                        </Text>
                        <TextInput
                            value={newMemberEmail}
                            onChangeText={setNewMemberEmail}
                            placeholder="rahul@gmail.com"
                            placeholderTextColor={PALETTE.mutedInk}
                            autoCapitalize="none"
                            keyboardType="email-address"
                            style={styles.modalInput}
                        />
                        <View style={styles.modalActions}>
                            <TouchableOpacity
                                style={styles.modalCancelBtn}
                                onPress={() => setAddMemberGroup(null)}
                            >
                                <Text style={styles.modalCancelText}>
                                    Cancel
                                </Text>
                            </TouchableOpacity>
                            <TouchableOpacity
                                style={styles.modalConfirmBtn}
                                disabled={addingMember}
                                onPress={handleAddMemberByEmail}
                            >
                                {addingMember ? (
                                    <ActivityIndicator
                                        size="small"
                                        color={PALETTE.canvas}
                                    />
                                ) : (
                                    <Text style={styles.modalConfirmText}>
                                        Add
                                    </Text>
                                )}
                            </TouchableOpacity>
                        </View>
                    </View>
                </View>
            </Modal>

            {/* UPDATE ROLE MODAL (HEAD ONLY) */}
            <Modal
                visible={!!roleTarget}
                transparent
                animationType="fade"
                onRequestClose={() => setRoleTarget(null)}
            >
                <View style={styles.modalOverlay}>
                    <View
                        style={[
                            styles.modalCard,
                            { width: isMobile ? "90%" : 340 },
                        ]}
                    >
                        <Text style={styles.modalTitle}>Change Role</Text>
                        <Text style={styles.modalSub}>
                            {roleTarget?.member?.name} (
                            {roleTarget?.member?.email})
                        </Text>
                        <View style={styles.roleOptionList}>
                            {ROLE_OPTIONS.map((roleOpt) => {
                                const active =
                                    roleTarget?.member?.role === roleOpt;
                                return (
                                    <TouchableOpacity
                                        key={roleOpt}
                                        disabled={updatingRole}
                                        style={[
                                            styles.roleOptionBtn,
                                            active && styles.roleOptionActive,
                                        ]}
                                        onPress={() =>
                                            handleUpdateMemberRole(roleOpt)
                                        }
                                    >
                                        <Text
                                            style={[
                                                styles.roleOptionText,
                                                active &&
                                                styles.roleOptionTextActive,
                                            ]}
                                        >
                                            {roleOpt}
                                        </Text>
                                    </TouchableOpacity>
                                );
                            })}
                        </View>
                        <TouchableOpacity
                            style={styles.roleCloseBtn}
                            onPress={() => setRoleTarget(null)}
                        >
                            <Text style={styles.modalCancelText}>Close</Text>
                        </TouchableOpacity>
                    </View>
                </View>
            </Modal>

            {/* LEAVE GROUP CONFIRMATION MODAL */}
            <Modal
                visible={!!confirmLeaveGroup}
                transparent
                animationType="fade"
                onRequestClose={() => setConfirmLeaveGroup(null)}
            >
                <View style={styles.modalOverlay}>
                    <View
                        style={[
                            styles.modalCard,
                            { width: isMobile ? "92%" : 380 },
                        ]}
                    >
                        <Text style={styles.modalTitle}>Leave Circle?</Text>
                        <Text style={styles.modalSub}>
                            Remove yourself from{" "}
                            {confirmLeaveGroup?.groupName || "this group"}?
                        </Text>
                        <View style={styles.modalActions}>
                            <TouchableOpacity
                                style={styles.modalCancelBtn}
                                onPress={() => setConfirmLeaveGroup(null)}
                            >
                                <Text style={styles.modalCancelText}>
                                    Cancel
                                </Text>
                            </TouchableOpacity>
                            <TouchableOpacity
                                style={styles.modalConfirmBtn}
                                onPress={() =>
                                    executeLeaveGroup(confirmLeaveGroup)
                                }
                            >
                                <Text style={styles.modalConfirmText}>
                                    Leave
                                </Text>
                            </TouchableOpacity>
                        </View>
                    </View>
                </View>
            </Modal>
        </ScrollView>
    );
}

const styles = StyleSheet.create({
    centerState: {
        flex: 1,
        backgroundColor: PALETTE.canvas,
        justifyContent: "center",
        alignItems: "center",
        gap: 10,
    },
    outer: { flex: 1, backgroundColor: PALETTE.canvas },
    outerContent: { paddingVertical: 18, paddingHorizontal: 14 },
    shell: { width: "100%", maxWidth: 1120, alignSelf: "center", gap: 16 },
    shellRow: { flexDirection: "row", alignItems: "flex-start" },
    shellColumn: { flexDirection: "column" },
    leftPane: { flex: 1, minWidth: 290 },
    rightPane: { flex: 1.6, minWidth: 340 },
    fullPane: { width: "100%" },

    cardShell: {
        backgroundColor: PALETTE.surface,
        borderRadius: 16,
        overflow: "hidden",
        borderWidth: 1,
        borderColor: PALETTE.border,
    },
    topDarkBar: {
        backgroundColor: PALETTE.dark,
        paddingHorizontal: 15,
        paddingVertical: 12,
        flexDirection: "row",
        alignItems: "center",
        justifyContent: "space-between",
    },
    topBarLeft: { flexDirection: "row", alignItems: "center", gap: 10 },
    geoPinAvatar: {
        width: 34,
        height: 34,
        borderRadius: 17,
        backgroundColor: PALETTE.teal,
        alignItems: "center",
        justifyContent: "center",
    },
    topBarTitle: { color: PALETTE.canvas, fontSize: 15, fontWeight: "700" },
    topBarSubtitle: { color: PALETTE.teal, fontSize: 11, fontWeight: "600" },
    countBadge: {
        backgroundColor: PALETTE.teal,
        paddingHorizontal: 8,
        paddingVertical: 1.5,
        borderRadius: 999,
    },
    countBadgeText: { color: PALETTE.dark, fontSize: 11, fontWeight: "700" },
    syncBtn: {
        width: 30,
        height: 30,
        borderRadius: 15,
        backgroundColor: PALETTE.accent,
        alignItems: "center",
        justifyContent: "center",
    },

    joinBody: { gap: 11 },
    eyebrow: {
        color: PALETTE.teal,
        fontSize: 10.5,
        fontWeight: "700",
        letterSpacing: 1.2,
    },
    joinTitle: { color: PALETTE.dark, fontSize: 18, fontWeight: "700" },
    inputBar: {
        flexDirection: "row",
        alignItems: "center",
        gap: 9,
        backgroundColor: PALETTE.canvas,
        borderWidth: 1,
        borderColor: PALETTE.tealBorder,
        borderRadius: 24,
        paddingLeft: 13,
        paddingRight: 4,
        paddingVertical: 4,
    },
    input: {
        flex: 1,
        color: PALETTE.dark,
        fontSize: 13.5,
        paddingVertical: 7,
        ...(Platform.OS === "web" ? { outlineStyle: "none" } : {}),
    },
    sendCircleBtn: {
        width: 36,
        height: 36,
        borderRadius: 18,
        backgroundColor: PALETTE.accent,
        alignItems: "center",
        justifyContent: "center",
    },
    disabledButton: { opacity: 0.55 },
    errorText: { color: PALETTE.accent, fontSize: 12, fontWeight: "600" },
    hintStrip: {
        flexDirection: "row",
        alignItems: "center",
        gap: 7,
        backgroundColor: PALETTE.surfaceTint,
        borderRadius: 10,
        padding: 9,
    },
    hintText: { flex: 1, color: PALETTE.dark, fontSize: 11.5, lineHeight: 16 },

    paneBody: { padding: 12, gap: 10 },
    feedbackBanner: {
        paddingHorizontal: 12,
        paddingVertical: 9,
        borderRadius: 10,
        borderWidth: 1,
    },
    feedbackSuccess: {
        backgroundColor: PALETTE.surfaceTint,
        borderColor: PALETTE.teal,
    },
    feedbackError: {
        backgroundColor: PALETTE.accentTint,
        borderColor: PALETTE.accent,
    },
    feedbackText: { color: PALETTE.dark, fontSize: 12.5, fontWeight: "600" },
    loadingText: { color: PALETTE.dark, fontSize: 13, fontWeight: "600" },

    emptyCard: {
        padding: 26,
        alignItems: "center",
        gap: 8,
        backgroundColor: PALETTE.canvas,
        borderRadius: 12,
    },
    emptyTitle: {
        color: PALETTE.dark,
        fontSize: 14.5,
        fontWeight: "600",
        textAlign: "center",
    },
    primaryBtn: {
        backgroundColor: PALETTE.accent,
        paddingHorizontal: 16,
        paddingVertical: 8,
        borderRadius: 9,
    },
    primaryBtnText: { color: PALETTE.canvas, fontSize: 13, fontWeight: "700" },

    groupList: { gap: 10 },
    groupCard: {
        backgroundColor: PALETTE.canvas,
        borderRadius: 12,
        borderWidth: 1,
        borderColor: PALETTE.border,
        overflow: "hidden",
    },
    groupHeader: {
        flexDirection: "row",
        alignItems: "center",
        justifyContent: "space-between",
        padding: 12,
        backgroundColor: PALETTE.surface,
        gap: 8,
    },
    groupMainTap: { flex: 1, flexDirection: "row", alignItems: "center", gap: 11 },
    groupAvatar: {
        width: 42,
        height: 42,
        borderRadius: 21,
        backgroundColor: PALETTE.dark,
        alignItems: "center",
        justifyContent: "center",
    },
    groupAvatarHead: { backgroundColor: PALETTE.accent },
    groupMetaWrap: { flex: 1, minWidth: 0, gap: 2 },
    groupTitleRow: { flexDirection: "row", alignItems: "center", gap: 7 },
    groupTitle: {
        color: PALETTE.dark,
        fontSize: 15,
        fontWeight: "700",
        flexShrink: 1,
    },
    groupSub: { color: PALETTE.mutedInk, fontSize: 12, fontWeight: "500" },

    inlineEditRow: { flexDirection: "row", alignItems: "center", gap: 6 },
    inlineEditInput: {
        flex: 1,
        backgroundColor: PALETTE.canvas,
        borderWidth: 1,
        borderColor: PALETTE.teal,
        borderRadius: 8,
        paddingHorizontal: 8,
        paddingVertical: 3,
        color: PALETTE.dark,
        fontSize: 14,
        fontWeight: "600",
        ...(Platform.OS === "web" ? { outlineStyle: "none" } : {}),
    },
    iconActionBtn: {
        width: 26,
        height: 26,
        borderRadius: 13,
        backgroundColor: PALETTE.teal,
        alignItems: "center",
        justifyContent: "center",
    },
    iconGhostBtn: {
        width: 26,
        height: 26,
        borderRadius: 13,
        backgroundColor: PALETTE.darkTint,
        alignItems: "center",
        justifyContent: "center",
    },

    headerIcons: { flexDirection: "row", alignItems: "center", gap: 8 },
    addIconBtn: {
        width: 30,
        height: 30,
        borderRadius: 15,
        backgroundColor: PALETTE.teal,
        alignItems: "center",
        justifyContent: "center",
    },
    leaveIconBtn: {
        width: 30,
        height: 30,
        borderRadius: 15,
        backgroundColor: PALETTE.accentTint,
        alignItems: "center",
        justifyContent: "center",
    },

    membersList: {
        borderTopWidth: 1,
        borderTopColor: PALETTE.border,
        backgroundColor: PALETTE.canvas,
    },
    memberRow: {
        flexDirection: "row",
        alignItems: "center",
        gap: 11,
        paddingHorizontal: 13,
        paddingVertical: 10,
        borderBottomWidth: 1,
        borderBottomColor: PALETTE.border,
    },
    memberRowLast: { borderBottomWidth: 0 },
    avatar: {
        width: 38,
        height: 38,
        borderRadius: 19,
        borderWidth: 1.5,
        borderColor: PALETTE.teal,
    },
    avatarPlaceholder: {
        width: 38,
        height: 38,
        borderRadius: 19,
        backgroundColor: PALETTE.teal,
        alignItems: "center",
        justifyContent: "center",
    },
    avatarHead: { backgroundColor: PALETTE.accent },
    avatarInitial: { color: PALETTE.dark, fontSize: 14, fontWeight: "700" },
    avatarHeadText: { color: PALETTE.canvas },
    memberInfo: { flex: 1, minWidth: 0, gap: 2 },
    memberName: { color: PALETTE.dark, fontSize: 13.5, fontWeight: "700" },
    emailRow: { flexDirection: "row", alignItems: "center", gap: 5 },
    memberEmail: { color: PALETTE.mutedInk, fontSize: 12 },
    roleBadge: {
        flexDirection: "row",
        alignItems: "center",
        gap: 3,
        paddingHorizontal: 9,
        paddingVertical: 4,
        borderRadius: 999,
    },
    roleHeadBadge: { backgroundColor: PALETTE.accent },
    roleMemberBadge: {
        backgroundColor: PALETTE.surfaceTint,
        borderWidth: 1,
        borderColor: PALETTE.tealBorder,
    },
    roleText: { fontSize: 11, fontWeight: "700" },
    roleHeadText: { color: PALETTE.canvas },
    roleMemberText: { color: PALETTE.dark },
    emptyMembersText: {
        padding: 14,
        textAlign: "center",
        color: PALETTE.mutedInk,
        fontSize: 12.5,
    },

    modalOverlay: {
        flex: 1,
        backgroundColor: PALETTE.overlay,
        justifyContent: "center",
        alignItems: "center",
        padding: 16,
    },
    modalCard: {
        backgroundColor: PALETTE.surface,
        borderRadius: 16,
        padding: 20,
        borderWidth: 1,
        borderColor: PALETTE.border,
        gap: 10,
    },
    modalTitle: { color: PALETTE.dark, fontSize: 17, fontWeight: "700" },
    modalSub: { color: PALETTE.mutedInk, fontSize: 13 },
    modalInput: {
        backgroundColor: PALETTE.canvas,
        borderWidth: 1,
        borderColor: PALETTE.tealBorder,
        borderRadius: 10,
        paddingHorizontal: 12,
        paddingVertical: 10,
        color: PALETTE.dark,
        fontSize: 14,
        ...(Platform.OS === "web" ? { outlineStyle: "none" } : {}),
    },
    modalActions: { flexDirection: "row", gap: 10, marginTop: 6 },
    modalCancelBtn: {
        flex: 1,
        minHeight: 40,
        borderRadius: 10,
        backgroundColor: PALETTE.darkTint,
        justifyContent: "center",
        alignItems: "center",
    },
    modalCancelText: { color: PALETTE.dark, fontSize: 13, fontWeight: "700" },
    modalConfirmBtn: {
        flex: 1,
        minHeight: 40,
        borderRadius: 10,
        backgroundColor: PALETTE.accent,
        justifyContent: "center",
        alignItems: "center",
    },
    modalConfirmText: {
        color: PALETTE.canvas,
        fontSize: 13,
        fontWeight: "700",
    },

    roleOptionList: { gap: 8, marginTop: 4 },
    roleOptionBtn: {
        paddingVertical: 10,
        paddingHorizontal: 14,
        borderRadius: 10,
        backgroundColor: PALETTE.canvas,
        borderWidth: 1,
        borderColor: PALETTE.border,
    },
    roleOptionActive: {
        backgroundColor: PALETTE.surfaceTint,
        borderColor: PALETTE.teal,
    },
    roleOptionText: { color: PALETTE.dark, fontSize: 13.5, fontWeight: "600" },
    roleOptionTextActive: { color: PALETTE.dark, fontWeight: "700" },
    roleCloseBtn: {
        marginTop: 4,
        paddingVertical: 9,
        alignItems: "center",
        borderRadius: 10,
        backgroundColor: PALETTE.darkTint,
    },
});