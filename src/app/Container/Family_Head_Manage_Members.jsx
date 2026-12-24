import { Feather, Ionicons } from "@expo/vector-icons";
import * as Clipboard from "expo-clipboard";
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
    updateDoc,
    where,
} from "firebase/firestore";
import { useCallback, useEffect, useState } from "react";
import {
    ActivityIndicator,
    Modal,
    Platform,
    Pressable,
    ScrollView,
    StatusBar,
    StyleSheet,
    Text,
    TextInput,
    TouchableOpacity,
    View,
    useWindowDimensions
} from "react-native";
import { auth, db } from "../context/firebase";

const PALETTE = {
    accent: "#FF5722", // Primary CTA, Head badge, active accents
    dark: "#303841", // Header bars, primary ink, structural chrome
    teal: "#76ABAE", // Geo-map accents, email/metadata, secondary pills
    canvas: "#EFE8DD", // Warm parchment canvas & surfaces
    // Alpha tints derived from the 4 hex codes
    surface: "#F7F3EC",
    accentTint: "rgba(255, 87, 34, 0.12)",
    tealTint: "rgba(118, 171, 174, 0.16)",
    darkTint: "rgba(48, 56, 65, 0.08)",
    border: "rgba(48, 56, 65, 0.15)",
    tealBorder: "rgba(118, 171, 174, 0.48)",
    mutedInk: "rgba(48, 56, 65, 0.68)",
    overlay: "rgba(48, 56, 65, 0.56)",
};

const ROLE_OPTIONS = ["Member", "Group Head"];

export default function Family_Head_Manage_Members() {
    const router = useRouter();
    const { width } = useWindowDimensions();
    const isMobile = width < 600;
    const isTablet = width >= 600 && width < 1000;

    const [currentUser, setCurrentUser] = useState(null);
    const [authLoading, setAuthLoading] = useState(true);

    const [groups, setGroups] = useState([]);
    const [selectedGroupId, setSelectedGroupId] = useState(null);
    const [groupsLoading, setGroupsLoading] = useState(true);
    const [groupsError, setGroupsError] = useState("");

    // Icon-triggered WhatsApp-style group rename
    const [isEditingGroupName, setIsEditingGroupName] = useState(false);
    const [groupNameInput, setGroupNameInput] = useState("");
    const [savingGroupName, setSavingGroupName] = useState(false);

    const [members, setMembers] = useState([]);
    const [membersLoading, setMembersLoading] = useState(false);
    const [membersError, setMembersError] = useState("");
    const [updatingMemberId, setUpdatingMemberId] = useState(null);

    const [search, setSearch] = useState("");
    const [selectedIds, setSelectedIds] = useState([]);
    const [feedback, setFeedback] = useState(null);

    // Add Member by email only
    const [addMemberModal, setAddMemberModal] = useState(false);
    const [email, setEmail] = useState("");
    const [formError, setFormError] = useState("");
    const [savingMember, setSavingMember] = useState(false);

    // Role picker modal (for quick role switching)
    const [roleModalMember, setRoleModalMember] = useState(null);

    const [confirmAction, setConfirmAction] = useState(null);
    const [actionLoading, setActionLoading] = useState(false);
    const [copiedId, setCopiedId] = useState(false);

    const selectedGroup =
        groups.find((group) => group.id === selectedGroupId) || null;

    const fetchManagedGroups = useCallback(async (uid) => {
        if (!uid) {
            setGroups([]);
            setSelectedGroupId(null);
            setGroupsLoading(false);
            return;
        }

        try {
            setGroupsLoading(true);
            setGroupsError("");

            const headQuery = query(
                collection(db, "groups"),
                where("headUid", "==", uid)
            );
            const headSnap = await getDocs(headQuery);

            const groupMap = new Map();
            headSnap.docs.forEach((groupDoc) => {
                groupMap.set(groupDoc.id, { id: groupDoc.id, ...groupDoc.data() });
            });

            try {
                const membershipQuery = query(
                    collectionGroup(db, "members"),
                    where("uid", "==", uid)
                );
                const membershipSnap = await getDocs(membershipQuery);
                const headGroupRefs = membershipSnap.docs
                    .filter((memberDoc) => memberDoc.data()?.role === "Group Head")
                    .map((memberDoc) => memberDoc.ref.parent.parent)
                    .filter((ref) => ref && !groupMap.has(ref.id));

                await Promise.all(
                    headGroupRefs.map(async (groupRef) => {
                        const groupSnap = await getDoc(groupRef);
                        if (groupSnap.exists()) {
                            groupMap.set(groupSnap.id, {
                                id: groupSnap.id,
                                ...groupSnap.data(),
                            });
                        }
                    })
                );
            } catch {
                // Fallback to headUid groups if collectionGroup index is pending.
            }

            const mergedGroups = Array.from(groupMap.values()).sort((a, b) => {
                const dateA = a.createdAt?.seconds || 0;
                const dateB = b.createdAt?.seconds || 0;
                return dateB - dateA;
            });

            setGroups(mergedGroups);
            setSelectedGroupId((previousId) => {
                if (
                    previousId &&
                    mergedGroups.some((group) => group.id === previousId)
                ) {
                    return previousId;
                }
                return mergedGroups[0]?.id || null;
            });
        } catch (err) {
            console.log("Fetch managed groups error:", err);
            setGroupsError(
                err.code === "permission-denied"
                    ? "Permission denied while loading your groups."
                    : "Unable to load your family groups. Please try again."
            );
        } finally {
            setGroupsLoading(false);
        }
    }, []);

    const fetchGroupMembers = useCallback(async (groupId) => {
        if (!groupId) {
            setMembers([]);
            setMembersLoading(false);
            return;
        }

        try {
            setMembersLoading(true);
            setMembersError("");
            setSelectedIds([]);

            const membersRef = collection(db, "groups", groupId, "members");
            const membersSnap = await getDocs(membersRef);

            const loadedMembers = await Promise.all(
                membersSnap.docs.map(async (memberDoc) => {
                    const memberUid = memberDoc.data()?.uid || memberDoc.id;
                    const memberData = memberDoc.data();
                    let userData = {};

                    try {
                        const userSnap = await getDoc(doc(db, "users", memberUid));
                        if (userSnap.exists()) {
                            userData = userSnap.data();
                        }
                    } catch {
                        // Keep member doc fields if user profile is unavailable.
                    }

                    return {
                        id: memberDoc.id,
                        uid: memberUid,
                        name:
                            memberData.name ||
                            userData.name ||
                            memberData.email?.split("@")[0] ||
                            "Family Member",
                        email: memberData.email || userData.email || "",
                        photoURL: memberData.photoURL || userData.photoURL || "",
                        role: memberData.role || "Member",
                        joinedAt: memberData.joinedAt || null,
                    };
                })
            );

            loadedMembers.sort((a, b) => {
                if (a.role === "Group Head" && b.role !== "Group Head") return -1;
                if (a.role !== "Group Head" && b.role === "Group Head") return 1;
                return (a.name || "").localeCompare(b.name || "");
            });

            setMembers(loadedMembers);
        } catch (err) {
            console.log("Fetch members error:", err);
            setMembersError(
                err.code === "permission-denied"
                    ? "Permission denied while loading members."
                    : "Unable to load group members. Please try again."
            );
        } finally {
            setMembersLoading(false);
        }
    }, []);

    useEffect(() => {
        const unsubscribe = onAuthStateChanged(auth, (user) => {
            setCurrentUser(user || null);
            setAuthLoading(false);
            if (user) {
                fetchManagedGroups(user.uid);
            } else {
                setGroups([]);
                setSelectedGroupId(null);
                setMembers([]);
                setGroupsLoading(false);
            }
        });
        return unsubscribe;
    }, [fetchManagedGroups]);

    useEffect(() => {
        setIsEditingGroupName(false);
        if (selectedGroup) {
            setGroupNameInput(selectedGroup.groupName || "");
            fetchGroupMembers(selectedGroup.id);
        } else {
            setGroupNameInput("");
            setMembers([]);
        }
    }, [selectedGroupId, selectedGroup?.id, fetchGroupMembers]);

    const filteredMembers = members.filter(
        (member) =>
            (member.name || "").toLowerCase().includes(search.toLowerCase()) ||
            (member.email || "").toLowerCase().includes(search.toLowerCase())
    );

    const headCount = members.filter(
        (member) => member.role === "Group Head"
    ).length;

    const handleSaveGroupName = async () => {
        if (!selectedGroup) return;
        const trimmed = groupNameInput.trim();
        if (trimmed.length < 3) {
            setFeedback({
                type: "error",
                text: "Group name must contain at least 3 characters.",
            });
            return;
        }
        if (trimmed === (selectedGroup.groupName || "").trim()) {
            setIsEditingGroupName(false);
            return;
        }

        try {
            setSavingGroupName(true);
            setFeedback(null);
            await updateDoc(doc(db, "groups", selectedGroup.id), {
                groupName: trimmed,
                updatedAt: serverTimestamp(),
            });
            setGroups((previous) =>
                previous.map((group) =>
                    group.id === selectedGroup.id
                        ? { ...group, groupName: trimmed }
                        : group
                )
            );
            setIsEditingGroupName(false);
            setFeedback({
                type: "success",
                text: `Group name updated to "${trimmed}".`,
            });
        } catch (err) {
            console.log("Update group name error:", err);
            setFeedback({
                type: "error",
                text:
                    err.code === "permission-denied"
                        ? "Permission denied while renaming this group."
                        : "Unable to save group name.",
            });
        } finally {
            setSavingGroupName(false);
        }
    };

    const handleCopyGroupId = async () => {
        if (!selectedGroup?.id) return;
        try {
            await Clipboard.setStringAsync(selectedGroup.id);
            setCopiedId(true);
            setTimeout(() => setCopiedId(false), 2000);
        } catch {
            // Clipboard fallback handled silently.
        }
    };

    const handleUpdateRole = async (member, nextRole) => {
        if (!selectedGroup || !member) return;
        const targetDocId = member.id || member.uid;
        const targetUid = member.uid || member.id;
        if (
            targetUid === currentUser?.uid &&
            headCount <= 1 &&
            nextRole !== "Group Head"
        ) {
            setFeedback({
                type: "error",
                text: "At least one Group Head is required in the group.",
            });
            return;
        }
        try {
            setUpdatingMemberId(targetDocId);
            setFeedback(null);
            const groupRef = doc(db, "groups", selectedGroup.id);
            const memberRef = doc(
                db,
                "groups",
                selectedGroup.id,
                "members",
                targetDocId
            );
            if (nextRole === "Group Head") {
                await runTransaction(db, async (transaction) => {
                    const groupSnap = await transaction.get(groupRef);
                    if (!groupSnap.exists()) {
                        throw new Error("Group document not found.");
                    }
                    transaction.update(memberRef, {
                        role: "Group Head",
                        updatedAt: serverTimestamp(),
                    });
                    transaction.update(groupRef, {
                        headUid: targetUid,
                        headName:
                            member.name || groupSnap.data()?.headName || "Family Head",
                        headEmail: member.email || groupSnap.data()?.headEmail || "",
                        updatedAt: serverTimestamp(),
                    });
                });
                setGroups((previous) =>
                    previous.map((group) =>
                        group.id === selectedGroup.id
                            ? {
                                ...group,
                                headUid: targetUid,
                                headName: member.name || group.headName,
                                headEmail: member.email || group.headEmail,
                            }
                            : group
                    )
                );
            } else {
                await updateDoc(memberRef, {
                    role: nextRole,
                    updatedAt: serverTimestamp(),
                });
            }
            setMembers((previous) =>
                previous.map((item) =>
                    (item.id || item.uid) === targetDocId
                        ? { ...item, role: nextRole }
                        : item
                )
            );
            setFeedback({
                type: "success",
                text: `${member.name} is now ${nextRole}.`,
            });
        } catch (err) {
            console.log("Role update error:", err);
            setFeedback({
                type: "error",
                text:
                    err.code === "permission-denied"
                        ? "Permission denied while updating member role."
                        : err.message || "Unable to update member role.",
            });
        } finally {
            setUpdatingMemberId(null);
            setRoleModalMember(null);
            setConfirmAction(null);
            setActionLoading(false);
        }
    };

    const toggleSelect = (id) => {
        setSelectedIds((previous) =>
            previous.includes(id)
                ? previous.filter((item) => item !== id)
                : [...previous, id]
        );
    };

    const selectAll = () => {
        if (selectedIds.length === filteredMembers.length) {
            setSelectedIds([]);
        } else {
            setSelectedIds(filteredMembers.map((member) => member.id));
        }
    };

    const openAddModal = () => {
        setEmail("");
        setFormError("");
        setAddMemberModal(true);
    };

    const addMemberByEmail = async () => {
        if (!selectedGroup) return;
        const trimmedEmail = email.trim().toLowerCase();
        const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
        if (!trimmedEmail || !emailPattern.test(trimmedEmail)) {
            setFormError("Please enter a valid email address.");
            return;
        }
        const duplicate = members.some(
            (member) => (member.email || "").toLowerCase() === trimmedEmail
        );
        if (duplicate) {
            setFormError("This email is already in your family group.");
            return;
        }
        try {
            setSavingMember(true);
            setFormError("");
            const userQuery = query(
                collection(db, "users"),
                where("email", "==", trimmedEmail)
            );
            const userSnap = await getDocs(userQuery);
            if (userSnap.empty) {
                setFormError(
                    "No registered user found with that email. Share your Group ID so they can join after signing up."
                );
                return;
            }
            const targetUserDoc = userSnap.docs[0];
            const targetUid = targetUserDoc.id;
            const targetData = targetUserDoc.data();
            const groupRef = doc(db, "groups", selectedGroup.id);
            const memberRef = doc(
                db,
                "groups",
                selectedGroup.id,
                "members",
                targetUid
            );
            await runTransaction(db, async (transaction) => {
                const existingMember = await transaction.get(memberRef);
                if (existingMember.exists()) {
                    throw new Error("This user is already in the group.");
                }
                const groupSnap = await transaction.get(groupRef);
                if (!groupSnap.exists()) {
                    throw new Error("Group document not found.");
                }
                transaction.set(memberRef, {
                    email: targetData.email || trimmedEmail,
                    joinedAt: serverTimestamp(),
                    name: targetData.name || trimmedEmail.split("@")[0],
                    photoURL: targetData.photoURL || "",
                    role: "Member",
                    uid: targetUid,
                });
                transaction.update(groupRef, {
                    memberCount: increment(1),
                    updatedAt: serverTimestamp(),
                });
            });
            await fetchGroupMembers(selectedGroup.id);
            setGroups((previous) =>
                previous.map((group) =>
                    group.id === selectedGroup.id
                        ? { ...group, memberCount: (group.memberCount || 0) + 1 }
                        : group
                )
            );
            setFeedback({
                type: "success",
                text: `${trimmedEmail} added to ${selectedGroup.groupName}.`,
            });
            setAddMemberModal(false);
        } catch (err) {
            console.log("Add member error:", err);
            setFormError(
                err.code === "permission-denied"
                    ? "Permission denied by Firestore security rules."
                    : err.message || "Unable to add member."
            );
        } finally {
            setSavingMember(false);
        }
    };

    const deleteMembers = async () => {
        if (!selectedGroup) return;
        const ids = (confirmAction?.ids || []).filter(
            (id) => id !== currentUser?.uid && id !== selectedGroup.headUid
        );
        if (ids.length === 0) {
            setFeedback({
                type: "error",
                text: "You cannot remove the primary Group Head from the group.",
            });
            setConfirmAction(null);
            return;
        }
        try {
            setActionLoading(true);
            setFeedback(null);
            const groupRef = doc(db, "groups", selectedGroup.id);
            await runTransaction(db, async (transaction) => {
                const groupSnap = await transaction.get(groupRef);
                let removedCount = 0;
                for (const id of ids) {
                    const memberRef = doc(db, "groups", selectedGroup.id, "members", id);
                    const memberSnap = await transaction.get(memberRef);
                    if (memberSnap.exists()) {
                        transaction.delete(memberRef);
                        removedCount += 1;
                    }
                }
                if (groupSnap.exists() && removedCount > 0) {
                    const currentCount = groupSnap.data()?.memberCount || 0;
                    transaction.update(groupRef, {
                        memberCount: Math.max(0, currentCount - removedCount),
                        updatedAt: serverTimestamp(),
                    });
                }
            });
            setMembers((previous) =>
                previous.filter((member) => !ids.includes(member.id))
            );
            setGroups((previous) =>
                previous.map((group) =>
                    group.id === selectedGroup.id
                        ? {
                            ...group,
                            memberCount: Math.max(
                                0,
                                (group.memberCount || members.length) - ids.length
                            ),
                        }
                        : group
                )
            );
            setSelectedIds((previous) => previous.filter((id) => !ids.includes(id)));
            setFeedback({
                type: "success",
                text: `Removed ${ids.length} member(s) from ${selectedGroup.groupName}.`,
            });
        } catch (err) {
            console.log("Delete members error:", err);
            setFeedback({
                type: "error",
                text: "Unable to remove selected member(s).",
            });
        } finally {
            setActionLoading(false);
            setConfirmAction(null);
        }
    };

    const confirmRoleChange = async () => {
        const targetMember = confirmAction?.member;
        const nextRole = confirmAction?.nextRole;
        if (!targetMember || !nextRole) return;
        setActionLoading(true);
        await handleUpdateRole(targetMember, nextRole);
    };

    const renderMember = (member) => {
        const selected = selectedIds.includes(member.id);
        const isHead = member.role === "Group Head";
        const isUpdating = updatingMemberId === member.id;
        const isSoleCurrentHead =
            member.uid === currentUser?.uid && headCount <= 1 && isHead;
        return (
            <View
                key={member.id}
                style={[
                    styles.memberCard,
                    selected && styles.selectedCard,
                    { width: isMobile ? "100%" : isTablet ? "48.5%" : "32%" },
                ]}
            >
                <View style={styles.memberTop}>
                    <TouchableOpacity
                        onPress={() => toggleSelect(member.id)}
                        style={styles.checkbox}
                    >
                        <Ionicons
                            name={selected ? "checkbox" : "square-outline"}
                            size={21}
                            color={selected ? PALETTE.teal : PALETTE.mutedInk}
                        />
                    </TouchableOpacity>
                    <View style={[styles.avatar, isHead && styles.avatarHead]}>
                        <Text style={styles.avatarText}>
                            {(member.name || "U")
                                .split(" ")
                                .map((word) => word[0])
                                .slice(0, 2)
                                .join("")
                                .toUpperCase()}
                        </Text>
                    </View>
                    <View style={styles.memberInfo}>
                        <Text style={styles.memberName} numberOfLines={1}>
                            {member.name}
                            {member.uid === currentUser?.uid ? " (You)" : ""}
                        </Text>
                        <Text style={styles.memberEmail} numberOfLines={1}>
                            {member.email || "No email"}
                        </Text>
                    </View>
                </View>
                <View style={styles.memberBottom}>
                    <TouchableOpacity
                        disabled={isUpdating || isSoleCurrentHead}
                        onPress={() => setRoleModalMember(member)}
                        style={[
                            styles.roleBadge,
                            isHead ? styles.headBadge : styles.memberBadge,
                        ]}
                        activeOpacity={0.75}
                    >
                        <Ionicons
                            name={isHead ? "shield-checkmark" : "person-outline"}
                            size={12.5}
                            color={isHead ? PALETTE.canvas : PALETTE.dark}
                        />
                        <Text
                            style={[
                                styles.roleText,
                                { color: isHead ? PALETTE.canvas : PALETTE.dark },
                            ]}
                        >
                            {member.role}
                        </Text>
                        <Feather
                            name="chevron-down"
                            size={12}
                            color={isHead ? PALETTE.canvas : PALETTE.dark}
                        />
                    </TouchableOpacity>
                    {member.uid !== currentUser?.uid &&
                        member.uid !== selectedGroup?.headUid ? (
                        <TouchableOpacity
                            onPress={() =>
                                setConfirmAction({ type: "delete", ids: [member.id] })
                            }
                            style={styles.deleteButton}
                        >
                            <Ionicons
                                name="trash-outline"
                                size={14}
                                color={PALETTE.accent}
                            />
                            <Text style={styles.deleteText}>Remove</Text>
                        </TouchableOpacity>
                    ) : null}
                </View>
            </View>
        );
    };

    if (authLoading) {
        return (
            <View style={styles.centerScreen}>
                <ActivityIndicator size="large" color={PALETTE.accent} />
                <Text style={styles.loadingLabel}>Checking your session...</Text>
            </View>
        );
    }

    if (!currentUser) {
        return (
            <View style={styles.centerScreen}>
                <View style={styles.emptyCardBox}>
                    <Feather name="lock" size={26} color={PALETTE.accent} />
                    <Text style={styles.emptyTitle}>Sign in required</Text>
                    <Text style={styles.emptySubtitle}>
                        Log in to manage your family groups and member roles.
                    </Text>
                    <TouchableOpacity
                        style={styles.primaryActionButton}
                        onPress={() => router.push("/Container/Login")}
                    >
                        <Text style={styles.primaryActionText}>Go to Login</Text>
                    </TouchableOpacity>
                </View>
            </View>
        );
    }

    return (
        <View style={styles.screen}>
            <StatusBar barStyle="light-content" />
            <ScrollView
                contentContainerStyle={[
                    styles.scrollContent,
                    { paddingHorizontal: isMobile ? 14 : 28 },
                ]}
                showsVerticalScrollIndicator={false}
                keyboardShouldPersistTaps="handled"
            >
                <View style={styles.container}>
                    {/* WhatsApp + Geo-Map Dark Slate Header */}
                    <View style={styles.topBar}>
                        <View style={styles.topBarLeft}>
                            <View style={styles.topBarIcon}>
                                <Ionicons
                                    name="location-outline"
                                    size={20}
                                    color={PALETTE.canvas}
                                />
                            </View>
                            <View>
                                <Text style={styles.topBarEyebrow}>GEO FAMILY ADMIN</Text>
                                <Text style={styles.pageTitle}>Manage Members</Text>
                            </View>
                        </View>
                        {selectedGroup ? (
                            <TouchableOpacity
                                style={styles.addButton}
                                onPress={openAddModal}
                                activeOpacity={0.85}
                            >
                                <Feather name="user-plus" size={16} color={PALETTE.canvas} />
                                <Text style={styles.addButtonText}>Add by Email</Text>
                            </TouchableOpacity>
                        ) : null}
                    </View>

                    {feedback ? (
                        <View
                            style={[
                                styles.feedbackBanner,
                                feedback.type === "error"
                                    ? styles.feedbackError
                                    : styles.feedbackSuccess,
                            ]}
                        >
                            <Feather
                                name={
                                    feedback.type === "error" ? "alert-circle" : "check-circle"
                                }
                                size={16}
                                color={
                                    feedback.type === "error" ? PALETTE.accent : PALETTE.teal
                                }
                            />
                            <Text style={styles.feedbackText}>{feedback.text}</Text>
                            <TouchableOpacity onPress={() => setFeedback(null)}>
                                <Ionicons name="close" size={18} color={PALETTE.dark} />
                            </TouchableOpacity>
                        </View>
                    ) : null}

                    {groupsLoading ? (
                        <View style={styles.sectionLoader}>
                            <ActivityIndicator size="large" color={PALETTE.accent} />
                            <Text style={styles.loadingLabel}>
                                Loading your family groups...
                            </Text>
                        </View>
                    ) : groupsError ? (
                        <View style={styles.emptyCardBox}>
                            <Feather
                                name="alert-triangle"
                                size={26}
                                color={PALETTE.accent}
                            />
                            <Text style={styles.emptyTitle}>Could not load groups</Text>
                            <Text style={styles.emptySubtitle}>{groupsError}</Text>
                            <TouchableOpacity
                                style={styles.primaryActionButton}
                                onPress={() => fetchManagedGroups(currentUser.uid)}
                            >
                                <Text style={styles.primaryActionText}>Try again</Text>
                            </TouchableOpacity>
                        </View>
                    ) : groups.length === 0 ? (
                        <View style={styles.emptyCardBox}>
                            <Ionicons name="people-outline" size={34} color={PALETTE.teal} />
                            <Text style={styles.emptyTitle}>No family groups yet</Text>
                            <Text style={styles.emptySubtitle}>
                                Create a family group first to invite members and manage roles.
                            </Text>
                            <TouchableOpacity
                                style={styles.primaryActionButton}
                                onPress={() => router.push("/Container/CreateGroup")}
                            >
                                <Text style={styles.primaryActionText}>Create Group</Text>
                            </TouchableOpacity>
                        </View>
                    ) : (
                        <>
                            {/* Group Switcher + Icon-Triggered Rename + Invite Key */}
                            <View style={styles.selectorCard}>
                                <View style={styles.selectorHeader}>
                                    <ScrollView
                                        horizontal
                                        showsHorizontalScrollIndicator={false}
                                        contentContainerStyle={styles.groupTabsRow}
                                    >
                                        {groups.map((group) => {
                                            const active = group.id === selectedGroup?.id;
                                            return (
                                                <TouchableOpacity
                                                    key={group.id}
                                                    onPress={() => setSelectedGroupId(group.id)}
                                                    style={[
                                                        styles.groupPill,
                                                        active && styles.groupPillActive,
                                                    ]}
                                                    activeOpacity={0.8}
                                                >
                                                    <Feather
                                                        name="users"
                                                        size={13.5}
                                                        color={active ? PALETTE.canvas : PALETTE.dark}
                                                    />
                                                    <Text
                                                        style={[
                                                            styles.groupPillText,
                                                            active && styles.groupPillTextActive,
                                                        ]}
                                                    >
                                                        {group.groupName || "Unnamed Group"}
                                                    </Text>
                                                    <View
                                                        style={[
                                                            styles.groupPillBadge,
                                                            active && styles.groupPillBadgeActive,
                                                        ]}
                                                    >
                                                        <Text
                                                            style={[
                                                                styles.groupPillBadgeText,
                                                                active && styles.groupPillBadgeTextActive,
                                                            ]}
                                                        >
                                                            {group.memberCount ?? 1}
                                                        </Text>
                                                    </View>
                                                </TouchableOpacity>
                                            );
                                        })}
                                    </ScrollView>
                                    <TouchableOpacity
                                        onPress={() => fetchManagedGroups(currentUser.uid)}
                                        style={styles.refreshChip}
                                    >
                                        <Feather
                                            name="refresh-cw"
                                            size={13.5}
                                            color={PALETTE.canvas}
                                        />
                                    </TouchableOpacity>
                                </View>

                                {selectedGroup ? (
                                    <View style={styles.groupMetaBar}>
                                        <View style={styles.groupTitleBlock}>
                                            {isEditingGroupName ? (
                                                <View style={styles.inlineRenameRow}>
                                                    <TextInput
                                                        value={groupNameInput}
                                                        onChangeText={setGroupNameInput}
                                                        autoFocus
                                                        maxLength={50}
                                                        style={styles.inlineRenameInput}
                                                        editable={!savingGroupName}
                                                    />
                                                    <TouchableOpacity
                                                        onPress={handleSaveGroupName}
                                                        disabled={savingGroupName}
                                                        style={styles.inlineConfirmBtn}
                                                    >
                                                        {savingGroupName ? (
                                                            <ActivityIndicator
                                                                size="small"
                                                                color={PALETTE.canvas}
                                                            />
                                                        ) : (
                                                            <Feather
                                                                name="check"
                                                                size={14}
                                                                color={PALETTE.canvas}
                                                            />
                                                        )}
                                                    </TouchableOpacity>
                                                    <TouchableOpacity
                                                        onPress={() => {
                                                            setIsEditingGroupName(false);
                                                            setGroupNameInput(selectedGroup.groupName || "");
                                                        }}
                                                        style={styles.inlineCancelBtn}
                                                    >
                                                        <Feather
                                                            name="x"
                                                            size={14}
                                                            color={PALETTE.dark}
                                                        />
                                                    </TouchableOpacity>
                                                </View>
                                            ) : (
                                                <View style={styles.groupTitleRow}>
                                                    <Text style={styles.selectedGroupTitle}>
                                                        {selectedGroup.groupName || "Family Group"}
                                                    </Text>
                                                    <TouchableOpacity
                                                        onPress={() => {
                                                            setGroupNameInput(selectedGroup.groupName || "");
                                                            setIsEditingGroupName(true);
                                                        }}
                                                        style={styles.editPencilBtn}
                                                        hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                                                    >
                                                        <Feather
                                                            name="edit-2"
                                                            size={14}
                                                            color={PALETTE.teal}
                                                        />
                                                    </TouchableOpacity>
                                                </View>
                                            )}
                                        </View>
                                        <TouchableOpacity
                                            onPress={handleCopyGroupId}
                                            style={styles.inviteChip}
                                        >
                                            <Feather
                                                name={copiedId ? "check" : "copy"}
                                                size={13}
                                                color={PALETTE.dark}
                                            />
                                            <Text numberOfLines={1} style={styles.inviteChipText}>
                                                {copiedId ? "Key Copied" : `Key: ${selectedGroup.id}`}
                                            </Text>
                                        </TouchableOpacity>
                                    </View>
                                ) : null}
                            </View>

                            {/* Stats Strip */}
                            <View
                                style={[styles.statsContainer, isMobile && styles.mobileStats]}
                            >
                                <View style={styles.statCard}>
                                    <View style={[styles.statIcon, styles.tealIcon]}>
                                        <Ionicons
                                            name="people-outline"
                                            size={19}
                                            color={PALETTE.dark}
                                        />
                                    </View>
                                    <View>
                                        <Text style={styles.statValue}>{members.length}</Text>
                                        <Text style={styles.statLabel}>Members</Text>
                                    </View>
                                </View>
                                <View style={styles.statCard}>
                                    <View style={[styles.statIcon, styles.accentIcon]}>
                                        <Ionicons
                                            name="shield-checkmark-outline"
                                            size={19}
                                            color={PALETTE.canvas}
                                        />
                                    </View>
                                    <View>
                                        <Text style={styles.statValue}>{headCount}</Text>
                                        <Text style={styles.statLabel}>Heads</Text>
                                    </View>
                                </View>
                                <View style={styles.statCard}>
                                    <View style={[styles.statIcon, styles.darkIcon]}>
                                        <Ionicons
                                            name="person-outline"
                                            size={19}
                                            color={PALETTE.canvas}
                                        />
                                    </View>
                                    <View>
                                        <Text style={styles.statValue}>
                                            {Math.max(0, members.length - headCount)}
                                        </Text>
                                        <Text style={styles.statLabel}>Others</Text>
                                    </View>
                                </View>
                            </View>

                            {/* Members Section */}
                            <View style={styles.section}>
                                <View style={styles.searchContainer}>
                                    <Ionicons
                                        name="search-outline"
                                        size={18}
                                        color={PALETTE.teal}
                                    />
                                    <TextInput
                                        value={search}
                                        onChangeText={setSearch}
                                        placeholder="Search member by name or email..."
                                        placeholderTextColor={PALETTE.mutedInk}
                                        style={styles.searchInput}
                                    />
                                    {search.length > 0 && (
                                        <TouchableOpacity onPress={() => setSearch("")}>
                                            <Ionicons
                                                name="close-circle"
                                                size={18}
                                                color={PALETTE.mutedInk}
                                            />
                                        </TouchableOpacity>
                                    )}
                                </View>
                                <View style={styles.selectionBar}>
                                    <TouchableOpacity
                                        onPress={selectAll}
                                        style={styles.selectAllButton}
                                    >
                                        <Ionicons
                                            name={
                                                filteredMembers.length > 0 &&
                                                    selectedIds.length === filteredMembers.length
                                                    ? "checkbox"
                                                    : "square-outline"
                                            }
                                            size={18}
                                            color={PALETTE.teal}
                                        />
                                        <Text style={styles.selectAllText}>Select all</Text>
                                    </TouchableOpacity>
                                    {selectedIds.length > 0 && (
                                        <View style={styles.selectedActions}>
                                            <Text style={styles.selectedCount}>
                                                {selectedIds.length} selected
                                            </Text>
                                            <TouchableOpacity
                                                style={styles.bulkDeleteButton}
                                                onPress={() =>
                                                    setConfirmAction({ type: "delete", ids: selectedIds })
                                                }
                                            >
                                                <Ionicons
                                                    name="trash-outline"
                                                    size={14}
                                                    color={PALETTE.accent}
                                                />
                                                <Text style={styles.deleteText}>Remove</Text>
                                            </TouchableOpacity>
                                        </View>
                                    )}
                                </View>
                                {membersLoading ? (
                                    <View style={styles.emptyState}>
                                        <ActivityIndicator size="large" color={PALETTE.accent} />
                                        <Text style={styles.emptySubtitle}>
                                            Loading group members...
                                        </Text>
                                    </View>
                                ) : membersError ? (
                                    <View style={styles.emptyState}>
                                        <Feather
                                            name="alert-circle"
                                            size={30}
                                            color={PALETTE.accent}
                                        />
                                        <Text style={styles.emptyTitle}>Unable to load members</Text>
                                        <Text style={styles.emptySubtitle}>{membersError}</Text>
                                        <TouchableOpacity
                                            style={styles.primaryActionButton}
                                            onPress={() => fetchGroupMembers(selectedGroup.id)}
                                        >
                                            <Text style={styles.primaryActionText}>Try again</Text>
                                        </TouchableOpacity>
                                    </View>
                                ) : (
                                    <>
                                        <View style={styles.memberGrid}>
                                            {filteredMembers.map(renderMember)}
                                        </View>
                                        {filteredMembers.length === 0 && (
                                            <View style={styles.emptyState}>
                                                <Ionicons
                                                    name="people-outline"
                                                    size={38}
                                                    color={PALETTE.teal}
                                                />
                                                <Text style={styles.emptyTitle}>No members found</Text>
                                            </View>
                                        )}
                                    </>
                                )}
                            </View>
                        </>
                    )}
                </View>
            </ScrollView>

            {/* Add Member by Email Only Modal */}
            <Modal
                visible={addMemberModal}
                transparent
                animationType="fade"
                onRequestClose={() => setAddMemberModal(false)}
            >
                <View style={styles.modalOverlay}>
                    <View
                        style={[styles.modalContent, { width: isMobile ? "92%" : 400 }]}
                    >
                        <View style={styles.modalHeader}>
                            <View>
                                <Text style={styles.modalTitle}>Add Member</Text>
                                <Text style={styles.modalSubtitle}>
                                    Invite a registered user by email only.
                                </Text>
                            </View>
                            <TouchableOpacity onPress={() => setAddMemberModal(false)}>
                                <Ionicons name="close" size={22} color={PALETTE.dark} />
                            </TouchableOpacity>
                        </View>
                        <View style={styles.inputContainer}>
                            <Ionicons name="mail-outline" size={18} color={PALETTE.teal} />
                            <TextInput
                                value={email}
                                onChangeText={setEmail}
                                placeholder="rahul@gmail.com"
                                placeholderTextColor={PALETTE.mutedInk}
                                keyboardType="email-address"
                                autoCapitalize="none"
                                style={styles.modalInput}
                                editable={!savingMember}
                            />
                        </View>
                        {formError ? (
                            <Text style={styles.errorText}>{formError}</Text>
                        ) : null}
                        <TouchableOpacity
                            style={[
                                styles.saveButton,
                                savingMember && styles.disabledOpacity,
                            ]}
                            onPress={addMemberByEmail}
                            disabled={savingMember}
                        >
                            {savingMember ? (
                                <ActivityIndicator color={PALETTE.canvas} />
                            ) : (
                                <Text style={styles.saveButtonText}>Add Member</Text>
                            )}
                        </TouchableOpacity>
                    </View>
                </View>
            </Modal>

            {/* Role-Only Selector Modal */}
            <Modal
                visible={!!roleModalMember}
                transparent
                animationType="fade"
                onRequestClose={() => setRoleModalMember(null)}
            >
                {/* Tap/click outside the box to close */}
                <Pressable
                    style={styles.modalOverlay}
                    onPress={() => setRoleModalMember(null)}
                >
                    {/* Stop clicks inside the modal from closing it */}
                    <Pressable
                        style={[styles.modalContent, { width: isMobile ? "90%" : 340 }]}
                        onPress={(e) => e.stopPropagation()}
                    >
                        <View style={styles.modalHeader}>
                            <Text style={styles.modalTitle}>Update Role</Text>
                            <TouchableOpacity
                                onPress={() => setRoleModalMember(null)}
                                hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
                            >
                                <Text style={styles.closeIcon}>✕</Text>
                            </TouchableOpacity>
                        </View>

                        <Text style={styles.modalSubtitle}>
                            {roleModalMember?.name} · {roleModalMember?.email}
                        </Text>

                        <View style={styles.roleOptionList}>
                            {ROLE_OPTIONS.map((roleOpt) => {
                                const active = roleModalMember?.role === roleOpt;
                                return (
                                    <TouchableOpacity
                                        key={roleOpt}
                                        style={[
                                            styles.roleOptionBtn,
                                            active && styles.roleOptionActive,
                                        ]}
                                        onPress={() => {
                                            setRoleModalMember(null);
                                            setConfirmAction({
                                                type: "role",
                                                member: roleModalMember,
                                                nextRole: roleOpt,
                                            });
                                        }}
                                    >
                                        <Text
                                            style={[
                                                styles.roleOptionText,
                                                active && styles.roleOptionTextActive,
                                            ]}
                                        >
                                            {roleOpt}
                                        </Text>
                                    </TouchableOpacity>
                                );
                            })}
                        </View>

                        {/* Cancel Button */}
                        <TouchableOpacity
                            style={styles.cancelBtn}
                            onPress={() => setRoleModalMember(null)}
                        >
                            <Text style={styles.cancelBtnText}>Cancel</Text>
                        </TouchableOpacity>
                    </Pressable>
                </Pressable>
            </Modal>

            {/* Confirm Action Modal */}
            <Modal
                visible={!!confirmAction}
                transparent
                animationType="fade"
                onRequestClose={() => !actionLoading && setConfirmAction(null)}
            >
                <View style={styles.modalOverlay}>
                    <View
                        style={[styles.confirmContent, { width: isMobile ? "90%" : 380 }]}
                    >
                        <Text style={styles.confirmTitle}>
                            {confirmAction?.type === "delete"
                                ? "Remove Member?"
                                : `Set Role to ${confirmAction?.nextRole}?`}
                        </Text>
                        <Text style={styles.confirmDescription}>
                            {confirmAction?.type === "delete"
                                ? "Remove selected member(s) from this circle?"
                                : `Update ${confirmAction?.member?.name}'s role to ${confirmAction?.nextRole}?`}
                        </Text>
                        <View style={styles.confirmActions}>
                            <TouchableOpacity
                                style={styles.confirmCancel}
                                onPress={() => setConfirmAction(null)}
                                disabled={actionLoading}
                            >
                                <Text style={styles.cancelText}>Cancel</Text>
                            </TouchableOpacity>
                            <TouchableOpacity
                                style={[
                                    styles.confirmButton,
                                    actionLoading && styles.disabledOpacity,
                                ]}
                                onPress={
                                    confirmAction?.type === "delete"
                                        ? deleteMembers
                                        : confirmRoleChange
                                }
                                disabled={actionLoading}
                            >
                                {actionLoading ? (
                                    <ActivityIndicator color={PALETTE.canvas} />
                                ) : (
                                    <Text style={styles.confirmButtonText}>Confirm</Text>
                                )}
                            </TouchableOpacity>
                        </View>
                    </View>
                </View>
            </Modal>
        </View>
    );
}

const styles = StyleSheet.create({
    modalHeader: {
        flexDirection: "row",
        justifyContent: "space-between",
        alignItems: "center",
        marginBottom: 4,
    },
    closeIcon: {
        fontSize: 18,
        fontWeight: "600",
        color: "#6B7280",
    },
    cancelBtn: {
        marginTop: 12,
        paddingVertical: 10,
        borderRadius: 8,
        backgroundColor: "#76ABAE",
        alignItems: "center",
    },
    cancelBtnText: {
        fontSize: 14,
        fontWeight: "600",
        color: "#374151",
    },
    centerScreen: {
        flex: 1,
        backgroundColor: PALETTE.canvas,
        justifyContent: "center",
        alignItems: "center",
        padding: 24,
        gap: 12,
    },
    loadingLabel: {
        fontSize: 13.5,
        color: PALETTE.mutedInk,
        fontWeight: "600",
    },
    screen: {
        flex: 1,
        backgroundColor: PALETTE.canvas,
    },
    scrollContent: {
        paddingTop: 22,
        paddingBottom: 42,
    },
    container: {
        width: "100%",
        maxWidth: 1140,
        alignSelf: "center",
        gap: 14,
    },

    topBar: {
        backgroundColor: PALETTE.dark,
        borderRadius: 16,
        padding: 16,
        flexDirection: "row",
        alignItems: "center",
        justifyContent: "space-between",
        flexWrap: "wrap",
        gap: 12,
    },
    topBarLeft: {
        flexDirection: "row",
        alignItems: "center",
        gap: 12,
    },
    topBarIcon: {
        width: 40,
        height: 40,
        borderRadius: 20,
        backgroundColor: PALETTE.teal,
        alignItems: "center",
        justifyContent: "center",
    },
    topBarEyebrow: {
        color: PALETTE.teal,
        fontSize: 10.5,
        fontWeight: "700",
        letterSpacing: 1.2,
    },
    pageTitle: {
        color: PALETTE.canvas,
        fontSize: 20,
        fontWeight: "700",
    },
    addButton: {
        flexDirection: "row",
        alignItems: "center",
        gap: 7,
        backgroundColor: PALETTE.accent,
        paddingHorizontal: 14,
        paddingVertical: 10,
        borderRadius: 11,
    },
    addButtonText: {
        color: PALETTE.canvas,
        fontSize: 13,
        fontWeight: "700",
    },

    feedbackBanner: {
        flexDirection: "row",
        alignItems: "center",
        gap: 10,
        paddingHorizontal: 14,
        paddingVertical: 11,
        borderRadius: 12,
        borderWidth: 1,
    },
    feedbackSuccess: {
        backgroundColor: PALETTE.tealTint,
        borderColor: PALETTE.teal,
    },
    feedbackError: {
        backgroundColor: PALETTE.accentTint,
        borderColor: PALETTE.accent,
    },
    feedbackText: {
        flex: 1,
        color: PALETTE.dark,
        fontSize: 13,
        fontWeight: "600",
    },

    selectorCard: {
        backgroundColor: PALETTE.surface,
        borderRadius: 16,
        borderWidth: 1,
        borderColor: PALETTE.border,
        padding: 14,
        gap: 12,
    },
    selectorHeader: {
        flexDirection: "row",
        alignItems: "center",
        gap: 10,
    },
    groupTabsRow: {
        gap: 8,
        paddingRight: 6,
    },
    groupPill: {
        flexDirection: "row",
        alignItems: "center",
        gap: 7,
        backgroundColor: PALETTE.canvas,
        borderWidth: 1,
        borderColor: PALETTE.border,
        paddingHorizontal: 12,
        paddingVertical: 8,
        borderRadius: 999,
    },
    groupPillActive: {
        backgroundColor: PALETTE.dark,
        borderColor: PALETTE.dark,
    },
    groupPillText: {
        color: PALETTE.dark,
        fontSize: 13,
        fontWeight: "600",
    },
    groupPillTextActive: {
        color: PALETTE.canvas,
    },
    groupPillBadge: {
        backgroundColor: PALETTE.tealTint,
        paddingHorizontal: 7,
        paddingVertical: 1,
        borderRadius: 999,
    },
    groupPillBadgeActive: {
        backgroundColor: PALETTE.teal,
    },
    groupPillBadgeText: {
        color: PALETTE.dark,
        fontSize: 11,
        fontWeight: "700",
    },
    groupPillBadgeTextActive: {
        color: PALETTE.dark,
    },
    refreshChip: {
        width: 34,
        height: 34,
        borderRadius: 17,
        backgroundColor: PALETTE.teal,
        alignItems: "center",
        justifyContent: "center",
    },

    groupMetaBar: {
        flexDirection: "row",
        alignItems: "center",
        justifyContent: "space-between",
        flexWrap: "wrap",
        gap: 10,
        paddingTop: 10,
        borderTopWidth: 1,
        borderTopColor: PALETTE.border,
    },
    groupTitleBlock: {
        flex: 1,
        minWidth: 200,
    },
    groupTitleRow: {
        flexDirection: "row",
        alignItems: "center",
        gap: 8,
    },
    selectedGroupTitle: {
        color: PALETTE.dark,
        fontSize: 17,
        fontWeight: "700",
    },
    editPencilBtn: {
        width: 28,
        height: 28,
        borderRadius: 14,
        backgroundColor: PALETTE.tealTint,
        alignItems: "center",
        justifyContent: "center",
    },
    inlineRenameRow: {
        flexDirection: "row",
        alignItems: "center",
        gap: 6,
    },
    inlineRenameInput: {
        flex: 1,
        backgroundColor: PALETTE.canvas,
        borderWidth: 1,
        borderColor: PALETTE.teal,
        borderRadius: 9,
        paddingHorizontal: 10,
        paddingVertical: 6,
        color: PALETTE.dark,
        fontSize: 14,
        fontWeight: "600",
        ...(Platform.OS === "web" ? { outlineStyle: "none" } : {}),
    },
    inlineConfirmBtn: {
        width: 32,
        height: 32,
        borderRadius: 16,
        backgroundColor: PALETTE.accent,
        alignItems: "center",
        justifyContent: "center",
    },
    inlineCancelBtn: {
        width: 32,
        height: 32,
        borderRadius: 16,
        backgroundColor: PALETTE.darkTint,
        alignItems: "center",
        justifyContent: "center",
    },
    inviteChip: {
        flexDirection: "row",
        alignItems: "center",
        gap: 6,
        backgroundColor: PALETTE.tealTint,
        borderWidth: 1,
        borderColor: PALETTE.tealBorder,
        paddingHorizontal: 11,
        paddingVertical: 6,
        borderRadius: 9,
        maxWidth: 260,
    },
    inviteChipText: {
        color: PALETTE.dark,
        fontSize: 12,
        fontWeight: "700",
    },

    statsContainer: {
        flexDirection: "row",
        gap: 12,
    },
    mobileStats: {
        flexDirection: "column",
    },
    statCard: {
        flex: 1,
        flexDirection: "row",
        alignItems: "center",
        gap: 12,
        backgroundColor: PALETTE.surface,
        borderRadius: 14,
        borderWidth: 1,
        borderColor: PALETTE.border,
        padding: 14,
    },
    statIcon: {
        width: 40,
        height: 40,
        borderRadius: 12,
        alignItems: "center",
        justifyContent: "center",
    },
    tealIcon: { backgroundColor: PALETTE.teal },
    accentIcon: { backgroundColor: PALETTE.accent },
    darkIcon: { backgroundColor: PALETTE.dark },
    statValue: {
        color: PALETTE.dark,
        fontSize: 19,
        fontWeight: "700",
    },
    statLabel: {
        color: PALETTE.mutedInk,
        fontSize: 12,
        fontWeight: "600",
    },

    section: {
        backgroundColor: PALETTE.surface,
        borderRadius: 16,
        borderWidth: 1,
        borderColor: PALETTE.border,
        padding: 14,
        gap: 12,
    },
    searchContainer: {
        flexDirection: "row",
        alignItems: "center",
        gap: 9,
        backgroundColor: PALETTE.canvas,
        borderWidth: 1,
        borderColor: PALETTE.tealBorder,
        borderRadius: 12,
        paddingHorizontal: 12,
    },
    searchInput: {
        flex: 1,
        color: PALETTE.dark,
        fontSize: 13.5,
        paddingVertical: 10,
        ...(Platform.OS === "web" ? { outlineStyle: "none" } : {}),
    },
    selectionBar: {
        flexDirection: "row",
        alignItems: "center",
        justifyContent: "space-between",
        flexWrap: "wrap",
        gap: 8,
    },
    selectAllButton: {
        flexDirection: "row",
        alignItems: "center",
        gap: 6,
    },
    selectAllText: {
        color: PALETTE.dark,
        fontSize: 13,
        fontWeight: "600",
    },
    selectedActions: {
        flexDirection: "row",
        alignItems: "center",
        gap: 10,
    },
    selectedCount: {
        color: PALETTE.mutedInk,
        fontSize: 12.5,
        fontWeight: "600",
    },
    bulkDeleteButton: {
        flexDirection: "row",
        alignItems: "center",
        gap: 5,
        backgroundColor: PALETTE.accentTint,
        borderWidth: 1,
        borderColor: PALETTE.accent,
        paddingHorizontal: 10,
        paddingVertical: 5,
        borderRadius: 8,
    },
    deleteText: {
        color: PALETTE.accent,
        fontSize: 12,
        fontWeight: "700",
    },

    memberGrid: {
        flexDirection: "row",
        flexWrap: "wrap",
        gap: 10,
    },
    memberCard: {
        backgroundColor: PALETTE.canvas,
        borderRadius: 14,
        borderWidth: 1,
        borderColor: PALETTE.border,
        padding: 12,
        gap: 10,
    },
    selectedCard: {
        borderColor: PALETTE.teal,
        backgroundColor: PALETTE.tealTint,
    },
    memberTop: {
        flexDirection: "row",
        alignItems: "center",
        gap: 9,
    },
    checkbox: {
        padding: 2,
    },
    avatar: {
        width: 38,
        height: 38,
        borderRadius: 19,
        backgroundColor: PALETTE.teal,
        alignItems: "center",
        justifyContent: "center",
    },
    avatarHead: {
        backgroundColor: PALETTE.accent,
    },
    avatarText: {
        color: PALETTE.canvas,
        fontSize: 13.5,
        fontWeight: "700",
    },
    memberInfo: {
        flex: 1,
        minWidth: 0,
    },
    memberName: {
        color: PALETTE.dark,
        fontSize: 14,
        fontWeight: "700",
    },
    memberEmail: {
        color: PALETTE.mutedInk,
        fontSize: 12,
    },
    memberBottom: {
        flexDirection: "row",
        alignItems: "center",
        justifyContent: "space-between",
        gap: 8,
    },
    roleBadge: {
        flexDirection: "row",
        alignItems: "center",
        gap: 5,
        paddingHorizontal: 9,
        paddingVertical: 4,
        borderRadius: 999,
    },
    headBadge: {
        backgroundColor: PALETTE.accent,
    },
    memberBadge: {
        backgroundColor: PALETTE.tealTint,
        borderWidth: 1,
        borderColor: PALETTE.tealBorder,
    },
    roleText: {
        fontSize: 11.5,
        fontWeight: "700",
    },
    deleteButton: {
        flexDirection: "row",
        alignItems: "center",
        gap: 4,
        paddingHorizontal: 8,
        paddingVertical: 4,
    },

    sectionLoader: {
        padding: 36,
        alignItems: "center",
        gap: 10,
    },
    emptyState: {
        padding: 28,
        alignItems: "center",
        gap: 8,
    },
    emptyCardBox: {
        backgroundColor: PALETTE.surface,
        borderRadius: 16,
        borderWidth: 1,
        borderColor: PALETTE.border,
        padding: 28,
        alignItems: "center",
        gap: 10,
    },
    emptyTitle: {
        color: PALETTE.dark,
        fontSize: 16,
        fontWeight: "700",
        textAlign: "center",
    },
    emptySubtitle: {
        color: PALETTE.mutedInk,
        fontSize: 13,
        textAlign: "center",
        maxWidth: 340,
    },
    primaryActionButton: {
        marginTop: 4,
        backgroundColor: PALETTE.accent,
        paddingHorizontal: 18,
        paddingVertical: 10,
        borderRadius: 10,
    },
    primaryActionText: {
        color: PALETTE.canvas,
        fontSize: 13,
        fontWeight: "700",
    },

    modalOverlay: {
        flex: 1,
        backgroundColor: PALETTE.overlay,
        justifyContent: "center",
        alignItems: "center",
        padding: 16,
    },
    modalContent: {
        backgroundColor: PALETTE.surface,
        borderRadius: 16,
        borderWidth: 1,
        borderColor: PALETTE.border,
        padding: 20,
        gap: 12,
    },
    modalHeader: {
        flexDirection: "row",
        alignItems: "flex-start",
        justifyContent: "space-between",
    },
    modalTitle: {
        color: PALETTE.dark,
        fontSize: 17,
        fontWeight: "700",
    },
    modalSubtitle: {
        color: PALETTE.mutedInk,
        fontSize: 12.5,
    },
    inputContainer: {
        flexDirection: "row",
        alignItems: "center",
        gap: 9,
        backgroundColor: PALETTE.canvas,
        borderWidth: 1,
        borderColor: PALETTE.tealBorder,
        borderRadius: 11,
        paddingHorizontal: 12,
    },
    modalInput: {
        flex: 1,
        color: PALETTE.dark,
        fontSize: 14,
        paddingVertical: 10,
        ...(Platform.OS === "web" ? { outlineStyle: "none" } : {}),
    },
    errorText: {
        color: PALETTE.accent,
        fontSize: 12.5,
        fontWeight: "600",
    },
    saveButton: {
        backgroundColor: PALETTE.accent,
        borderRadius: 11,
        minHeight: 44,
        alignItems: "center",
        justifyContent: "center",
    },
    saveButtonText: {
        color: PALETTE.canvas,
        fontSize: 14,
        fontWeight: "700",
    },
    disabledOpacity: {
        opacity: 0.55,
    },

    roleOptionList: {
        gap: 8,
    },
    roleOptionBtn: {
        paddingVertical: 10,
        paddingHorizontal: 14,
        borderRadius: 10,
        backgroundColor: PALETTE.canvas,
        borderWidth: 1,
        borderColor: PALETTE.border,
    },
    roleOptionActive: {
        backgroundColor: PALETTE.tealTint,
        borderColor: PALETTE.teal,
    },
    roleOptionText: {
        color: PALETTE.dark,
        fontSize: 13.5,
        fontWeight: "600",
    },
    roleOptionTextActive: {
        fontWeight: "700",
    },

    confirmContent: {
        backgroundColor: PALETTE.surface,
        borderRadius: 16,
        borderWidth: 1,
        borderColor: PALETTE.border,
        padding: 20,
        gap: 10,
    },
    confirmTitle: {
        color: PALETTE.dark,
        fontSize: 17,
        fontWeight: "700",
    },
    confirmDescription: {
        color: PALETTE.mutedInk,
        fontSize: 13,
        lineHeight: 19,
    },
    confirmActions: {
        flexDirection: "row",
        gap: 10,
        marginTop: 6,
    },
    confirmCancel: {
        flex: 1,
        minHeight: 42,
        borderRadius: 10,
        backgroundColor: PALETTE.darkTint,
        alignItems: "center",
        justifyContent: "center",
    },
    cancelText: {
        color: PALETTE.dark,
        fontSize: 13,
        fontWeight: "700",
    },
    confirmButton: {
        flex: 1,
        minHeight: 42,
        borderRadius: 10,
        backgroundColor: PALETTE.accent,
        alignItems: "center",
        justifyContent: "center",
    },
    confirmButtonText: {
        color: PALETTE.canvas,
        fontSize: 13,
        fontWeight: "700",
    },
});