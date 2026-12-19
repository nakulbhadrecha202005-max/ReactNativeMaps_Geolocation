
import React, { useState } from "react";
import {
    View,
    Text,
    StyleSheet,
    ScrollView,
    TextInput,
    TouchableOpacity,
    Modal,
    useWindowDimensions,
    StatusBar,
} from "react-native";
import { Ionicons } from "@expo/vector-icons";

const COLORS = {
    cream: "#EFE8DD",
    teal: "#76ABAE",
    dark: "#303841",
    coral: "#D98268",
    white: "#FFFFFF",
    muted: "#747B80",
    border: "#D8D0C4",
    lightTeal: "#E5F0EF",
    lightCoral: "#F9EAE5",
    background: "#F8F6F2",
    green: "#39856F",
    lightGreen: "#E6F2ED",
};

const initialMembers = [
    {
        id: "1",
        name: "Rahul Sharma",
        email: "rahul@example.com",
        role: "Group Head",
    },
    {
        id: "2",
        name: "Priya Sharma",
        email: "priya@example.com",
        role: "Member",
    },
    {
        id: "3",
        name: "Amit Sharma",
        email: "amit@example.com",
        role: "Member",
    },
    {
        id: "4",
        name: "Neha Sharma",
        email: "neha@example.com",
        role: "Member",
    },
];

export default function Family_Head_Manage_Members() {
    const { width } = useWindowDimensions();

    const isMobile = width < 600;
    const isTablet = width >= 600 && width < 1000;

    const [members, setMembers] = useState(initialMembers);
    const [search, setSearch] = useState("");
    const [selectedIds, setSelectedIds] = useState([]);

    const [memberModal, setMemberModal] = useState(false);
    const [editingMember, setEditingMember] = useState(null);

    const [name, setName] = useState("");
    const [email, setEmail] = useState("");
    const [formError, setFormError] = useState("");

    const [confirmAction, setConfirmAction] = useState(null);

    const filteredMembers = members.filter(
        (member) =>
            member.name.toLowerCase().includes(search.toLowerCase()) ||
            member.email.toLowerCase().includes(search.toLowerCase())
    );

    const headCount = members.filter(
        (member) => member.role === "Group Head"
    ).length;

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
        setEditingMember(null);
        setName("");
        setEmail("");
        setFormError("");
        setMemberModal(true);
    };

    const openEditModal = (member) => {
        setEditingMember(member);
        setName(member.name);
        setEmail(member.email);
        setFormError("");
        setMemberModal(true);
    };

    const saveMember = () => {
        if (!name.trim() || !email.trim()) {
            setFormError("Please enter both name and email.");
            return;
        }

        const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

        if (!emailPattern.test(email.trim())) {
            setFormError("Please enter a valid email address.");
            return;
        }

        const duplicate = members.some(
            (member) =>
                member.email.toLowerCase() === email.trim().toLowerCase() &&
                member.id !== editingMember?.id
        );

        if (duplicate) {
            setFormError("This email is already in your family group.");
            return;
        }

        if (editingMember) {
            setMembers((previous) =>
                previous.map((member) =>
                    member.id === editingMember.id
                        ? { ...member, name: name.trim(), email: email.trim() }
                        : member
                )
            );
        } else {
            const newMember = {
                id: Date.now().toString(),
                name: name.trim(),
                email: email.trim(),
                role: "Member",
            };

            setMembers((previous) => [...previous, newMember]);
        }

        setMemberModal(false);
        setEditingMember(null);
    };

    const deleteMembers = () => {
        const ids = confirmAction?.ids || [];

        setMembers((previous) =>
            previous.filter((member) => !ids.includes(member.id))
        );

        setSelectedIds((previous) =>
            previous.filter((id) => !ids.includes(id))
        );

        setConfirmAction(null);
    };

    const transferHead = () => {
        const newHeadId = confirmAction?.ids?.[0];

        if (!newHeadId) return;

        setMembers((previous) =>
            previous.map((member) => ({
                ...member,
                role: member.id === newHeadId ? "Group Head" : "Member",
            }))
        );

        setSelectedIds([]);
        setConfirmAction(null);
    };

    const selectedHead = members.find(
        (member) =>
            selectedIds.includes(member.id) &&
            member.role === "Group Head"
    );

    const renderMember = (member) => {
        const selected = selectedIds.includes(member.id);
        const isHead = member.role === "Group Head";

        return (
            <View
                key={member.id}
                style={[
                    styles.memberCard,
                    selected && styles.selectedCard,
                    {
                        width: isMobile ? "100%" : isTablet ? "48.5%" : "32%",
                    },
                ]}
            >
                <View style={styles.memberTop}>
                    <TouchableOpacity
                        onPress={() => toggleSelect(member.id)}
                        style={styles.checkbox}
                    >
                        <Ionicons
                            name={selected ? "checkbox" : "square-outline"}
                            size={23}
                            color={selected ? COLORS.teal : COLORS.muted}
                        />
                    </TouchableOpacity>

                    <View style={styles.avatar}>
                        <Text style={styles.avatarText}>
                            {member.name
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
                        </Text>
                        <Text style={styles.memberEmail} numberOfLines={1}>
                            {member.email}
                        </Text>
                    </View>

                    <TouchableOpacity
                        onPress={() => openEditModal(member)}
                        style={styles.iconButton}
                    >
                        <Ionicons
                            name="create-outline"
                            size={19}
                            color={COLORS.dark}
                        />
                    </TouchableOpacity>
                </View>

                <View style={styles.memberBottom}>
                    <View
                        style={[
                            styles.roleBadge,
                            isHead ? styles.headBadge : styles.memberBadge,
                        ]}
                    >
                        <Ionicons
                            name={isHead ? "shield-checkmark" : "person-outline"}
                            size={13}
                            color={isHead ? COLORS.green : COLORS.dark}
                        />
                        <Text
                            style={[
                                styles.roleText,
                                { color: isHead ? COLORS.green : COLORS.dark },
                            ]}
                        >
                            {member.role}
                        </Text>
                    </View>

                    <TouchableOpacity
                        onPress={() =>
                            setConfirmAction({
                                type: "delete",
                                ids: [member.id],
                            })
                        }
                        style={styles.deleteButton}
                    >
                        <Ionicons
                            name="trash-outline"
                            size={15}
                            color={COLORS.coral}
                        />
                        <Text style={styles.deleteText}>Remove</Text>
                    </TouchableOpacity>
                </View>
            </View>
        );
    };

    return (
        <View style={styles.screen}>
            <StatusBar barStyle="dark-content" />

            <ScrollView
                contentContainerStyle={[
                    styles.scrollContent,
                    { paddingHorizontal: isMobile ? 16 : 30 },
                ]}
                showsVerticalScrollIndicator={false}
            >
                <View style={styles.container}>
                    {/* Header */}
                    <View style={styles.header}>
                        <View style={styles.headerText}>
                            <Text style={styles.eyebrow}>FAMILY MANAGEMENT</Text>

                            <Text style={styles.pageTitle}>
                                Manage Members
                            </Text>

                            <Text style={styles.subtitle}>
                                Manage your family group, members and leadership.
                            </Text>
                        </View>

                        <TouchableOpacity
                            style={styles.addButton}
                            onPress={openAddModal}
                            activeOpacity={0.85}
                        >
                            <Ionicons name="person-add-outline" size={19} color="#fff" />
                            <Text style={styles.addButtonText}>Add Member</Text>
                        </TouchableOpacity>
                    </View>

                    {/* Statistics */}
                    <View
                        style={[
                            styles.statsContainer,
                            isMobile && styles.mobileStats,
                        ]}
                    >
                        <View style={styles.statCard}>
                            <View style={[styles.statIcon, styles.tealIcon]}>
                                <Ionicons name="people-outline" size={21} color={COLORS.teal} />
                            </View>
                            <View>
                                <Text style={styles.statValue}>{members.length}</Text>
                                <Text style={styles.statLabel}>Total Members</Text>
                            </View>
                        </View>

                        <View style={styles.statCard}>
                            <View style={[styles.statIcon, styles.greenIcon]}>
                                <Ionicons
                                    name="shield-checkmark-outline"
                                    size={21}
                                    color={COLORS.green}
                                />
                            </View>
                            <View>
                                <Text style={styles.statValue}>{headCount}</Text>
                                <Text style={styles.statLabel}>Group Head</Text>
                            </View>
                        </View>

                        <View style={styles.statCard}>
                            <View style={[styles.statIcon, styles.coralIcon]}>
                                <Ionicons
                                    name="person-outline"
                                    size={21}
                                    color={COLORS.coral}
                                />
                            </View>
                            <View>
                                <Text style={styles.statValue}>
                                    {members.length - headCount}
                                </Text>
                                <Text style={styles.statLabel}>Family Members</Text>
                            </View>
                        </View>
                    </View>

                    {/* Member section */}
                    <View style={styles.section}>
                        <View style={styles.sectionHeader}>
                            <View>
                                <Text style={styles.sectionTitle}>Your Family</Text>
                                <Text style={styles.sectionSubtitle}>
                                    View and manage everyone in your group.
                                </Text>
                            </View>

                            <Text style={styles.countText}>
                                {filteredMembers.length} members
                            </Text>
                        </View>

                        {/* Search */}
                        <View style={styles.searchContainer}>
                            <Ionicons
                                name="search-outline"
                                size={20}
                                color={COLORS.muted}
                            />

                            <TextInput
                                value={search}
                                onChangeText={setSearch}
                                placeholder="Search by name or email..."
                                placeholderTextColor="#92989B"
                                style={styles.searchInput}
                            />

                            {search.length > 0 && (
                                <TouchableOpacity onPress={() => setSearch("")}>
                                    <Ionicons
                                        name="close-circle"
                                        size={19}
                                        color={COLORS.muted}
                                    />
                                </TouchableOpacity>
                            )}
                        </View>

                        {/* Selection actions */}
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
                                    size={19}
                                    color={COLORS.teal}
                                />
                                <Text style={styles.selectAllText}>Select all</Text>
                            </TouchableOpacity>

                            {selectedIds.length > 0 && (
                                <View style={styles.selectedActions}>
                                    <Text style={styles.selectedCount}>
                                        {selectedIds.length} selected
                                    </Text>

                                    {selectedIds.length === 1 && !selectedHead && (
                                        <TouchableOpacity
                                            style={styles.promoteButton}
                                            onPress={() =>
                                                setConfirmAction({
                                                    type: "transfer",
                                                    ids: selectedIds,
                                                })
                                            }
                                        >
                                            <Ionicons
                                                name="shield-checkmark-outline"
                                                size={15}
                                                color={COLORS.green}
                                            />
                                            <Text style={styles.promoteText}>
                                                Make Group Head
                                            </Text>
                                        </TouchableOpacity>
                                    )}

                                    <TouchableOpacity
                                        style={styles.bulkDeleteButton}
                                        onPress={() =>
                                            setConfirmAction({
                                                type: "delete",
                                                ids: selectedIds,
                                            })
                                        }
                                    >
                                        <Ionicons
                                            name="trash-outline"
                                            size={15}
                                            color={COLORS.coral}
                                        />
                                        <Text style={styles.deleteText}>Remove</Text>
                                    </TouchableOpacity>
                                </View>
                            )}
                        </View>

                        {/* Member cards */}
                        <View style={styles.memberGrid}>
                            {filteredMembers.map(renderMember)}
                        </View>

                        {filteredMembers.length === 0 && (
                            <View style={styles.emptyState}>
                                <Ionicons
                                    name="people-outline"
                                    size={42}
                                    color={COLORS.teal}
                                />
                                <Text style={styles.emptyTitle}>No members found</Text>
                                <Text style={styles.emptySubtitle}>
                                    Try another search or add a new member.
                                </Text>
                            </View>
                        )}
                    </View>

                    {/* Group Head information */}
                    <View style={styles.infoBox}>
                        <View style={styles.infoIcon}>
                            <Ionicons
                                name="information-circle-outline"
                                size={22}
                                color={COLORS.teal}
                            />
                        </View>

                        <View style={{ flex: 1 }}>
                            <Text style={styles.infoTitle}>
                                About Group Head permissions
                            </Text>
                            <Text style={styles.infoText}>
                                The Group Head manages family members, invitations and group
                                settings. Transferring leadership gives the selected member
                                the Group Head role and changes the previous head to Member.
                            </Text>
                        </View>
                    </View>
                </View>
            </ScrollView>

            {/* Add / Edit Member Modal */}
            <Modal
                visible={memberModal}
                transparent
                animationType="fade"
                onRequestClose={() => setMemberModal(false)}
            >
                <View style={styles.modalOverlay}>
                    <View
                        style={[
                            styles.modalContent,
                            { width: isMobile ? "92%" : 440 },
                        ]}
                    >
                        <View style={styles.modalHeader}>
                            <View>
                                <Text style={styles.modalTitle}>
                                    {editingMember ? "Edit Member" : "Add Family Member"}
                                </Text>
                                <Text style={styles.modalSubtitle}>
                                    Enter the member's details below.
                                </Text>
                            </View>

                            <TouchableOpacity
                                onPress={() => setMemberModal(false)}
                                style={styles.closeButton}
                            >
                                <Ionicons
                                    name="close"
                                    size={22}
                                    color={COLORS.dark}
                                />
                            </TouchableOpacity>
                        </View>

                        <Text style={styles.inputLabel}>Full Name</Text>
                        <View style={styles.inputContainer}>
                            <Ionicons
                                name="person-outline"
                                size={19}
                                color={COLORS.muted}
                            />
                            <TextInput
                                value={name}
                                onChangeText={setName}
                                placeholder="Enter full name"
                                style={styles.modalInput}
                            />
                        </View>

                        <Text style={styles.inputLabel}>Email Address</Text>
                        <View style={styles.inputContainer}>
                            <Ionicons
                                name="mail-outline"
                                size={19}
                                color={COLORS.muted}
                            />
                            <TextInput
                                value={email}
                                onChangeText={setEmail}
                                placeholder="Enter email address"
                                keyboardType="email-address"
                                autoCapitalize="none"
                                style={styles.modalInput}
                            />
                        </View>

                        {formError ? (
                            <Text style={styles.errorText}>{formError}</Text>
                        ) : null}

                        <TouchableOpacity
                            style={styles.saveButton}
                            onPress={saveMember}
                        >
                            <Text style={styles.saveButtonText}>
                                {editingMember ? "Save Changes" : "Add Member"}
                            </Text>
                        </TouchableOpacity>

                        <TouchableOpacity
                            style={styles.cancelButton}
                            onPress={() => setMemberModal(false)}
                        >
                            <Text style={styles.cancelText}>Cancel</Text>
                        </TouchableOpacity>
                    </View>
                </View>
            </Modal>

            {/* Confirmation Modal */}
            <Modal
                visible={!!confirmAction}
                transparent
                animationType="fade"
                onRequestClose={() => setConfirmAction(null)}
            >
                <View style={styles.modalOverlay}>
                    <View
                        style={[
                            styles.confirmContent,
                            { width: isMobile ? "90%" : 400 },
                        ]}
                    >
                        <View style={styles.confirmIcon}>
                            <Ionicons
                                name={
                                    confirmAction?.type === "delete"
                                        ? "trash-outline"
                                        : "shield-checkmark-outline"
                                }
                                size={27}
                                color={
                                    confirmAction?.type === "delete"
                                        ? COLORS.coral
                                        : COLORS.green
                                }
                            />
                        </View>

                        <Text style={styles.confirmTitle}>
                            {confirmAction?.type === "delete"
                                ? "Remove Member?"
                                : "Transfer Group Leadership?"}
                        </Text>

                        <Text style={styles.confirmDescription}>
                            {confirmAction?.type === "delete"
                                ? "Are you sure you want to remove the selected member(s) from this group?"
                                : "The selected member will become the new Group Head. The current Group Head will become a Member."}
                        </Text>

                        <View style={styles.confirmActions}>
                            <TouchableOpacity
                                style={styles.confirmCancel}
                                onPress={() => setConfirmAction(null)}
                            >
                                <Text style={styles.cancelText}>Cancel</Text>
                            </TouchableOpacity>

                            <TouchableOpacity
                                style={[
                                    styles.confirmButton,
                                    confirmAction?.type === "delete"
                                        ? styles.confirmDelete
                                        : styles.confirmTransfer,
                                ]}
                                onPress={
                                    confirmAction?.type === "delete"
                                        ? deleteMembers
                                        : transferHead
                                }
                            >
                                <Text style={styles.confirmButtonText}>
                                    {confirmAction?.type === "delete"
                                        ? "Remove"
                                        : "Transfer"}
                                </Text>
                            </TouchableOpacity>
                        </View>
                    </View>
                </View>
            </Modal>
        </View>
    );
}

const styles = StyleSheet.create({
    screen: {
        flex: 1,
        backgroundColor: COLORS.background,
    },
    scrollContent: {
        paddingTop: 30,
        paddingBottom: 45,
    },
    container: {
        width: "100%",
        maxWidth: 1250,
        alignSelf: "center",
    },
    header: {
        flexDirection: "row",
        alignItems: "center",
        justifyContent: "space-between",
        flexWrap: "wrap",
        gap: 18,
        marginBottom: 25,
    },
    headerText: {
        flex: 1,
        minWidth: 200,
    },
    eyebrow: {
        fontSize: 11,
        fontWeight: "800",
        letterSpacing: 1.7,
        color: COLORS.teal,
        marginBottom: 7,
    },
    pageTitle: {
        fontSize: 29,
        fontWeight: "800",
        color: COLORS.dark,
    },
    subtitle: {
        fontSize: 14,
        color: COLORS.muted,
        marginTop: 6,
        lineHeight: 21,
    },
    addButton: {
        backgroundColor: COLORS.dark,
        flexDirection: "row",
        alignItems: "center",
        justifyContent: "center",
        paddingHorizontal: 19,
        paddingVertical: 13,
        borderRadius: 10,
        gap: 9,
    },
    addButtonText: {
        color: COLORS.white,
        fontSize: 13,
        fontWeight: "700",
    },
    statsContainer: {
        flexDirection: "row",
        flexWrap: "wrap",
        gap: 13,
        marginBottom: 27,
    },
    mobileStats: {
        flexDirection: "column",
    },
    statCard: {
        flex: 1,
        minWidth: 160,
        backgroundColor: COLORS.white,
        borderRadius: 13,
        borderWidth: 1,
        borderColor: "#EAE5DC",
        padding: 17,
        flexDirection: "row",
        alignItems: "center",
        gap: 13,
    },
    statIcon: {
        width: 43,
        height: 43,
        borderRadius: 12,
        alignItems: "center",
        justifyContent: "center",
    },
    tealIcon: {
        backgroundColor: COLORS.lightTeal,
    },
    greenIcon: {
        backgroundColor: COLORS.lightGreen,
    },
    coralIcon: {
        backgroundColor: COLORS.lightCoral,
    },
    statValue: {
        fontSize: 23,
        fontWeight: "800",
        color: COLORS.dark,
    },
    statLabel: {
        fontSize: 12,
        color: COLORS.muted,
        marginTop: 2,
    },
    section: {
        backgroundColor: COLORS.white,
        borderRadius: 16,
        padding: 21,
        borderWidth: 1,
        borderColor: "#EAE5DC",
    },
    sectionHeader: {
        flexDirection: "row",
        justifyContent: "space-between",
        alignItems: "center",
        flexWrap: "wrap",
        gap: 10,
        marginBottom: 18,
    },
    sectionTitle: {
        fontSize: 19,
        fontWeight: "800",
        color: COLORS.dark,
    },
    sectionSubtitle: {
        fontSize: 12,
        color: COLORS.muted,
        marginTop: 5,
    },
    countText: {
        color: COLORS.teal,
        fontWeight: "700",
        fontSize: 12,
    },
    searchContainer: {
        height: 47,
        borderRadius: 9,
        borderWidth: 1,
        borderColor: COLORS.border,
        flexDirection: "row",
        alignItems: "center",
        paddingHorizontal: 13,
        gap: 10,
        backgroundColor: "#FDFCFB",
    },
    searchInput: {
        flex: 1,
        color: COLORS.dark,
        fontSize: 13,
        outlineStyle: "none",
    },
    selectionBar: {
        flexDirection: "row",
        alignItems: "center",
        justifyContent: "space-between",
        flexWrap: "wrap",
        gap: 12,
        marginTop: 18,
        marginBottom: 17,
    },
    selectAllButton: {
        flexDirection: "row",
        alignItems: "center",
        gap: 7,
    },
    selectAllText: {
        color: COLORS.dark,
        fontSize: 12,
        fontWeight: "600",
    },
    selectedActions: {
        flexDirection: "row",
        alignItems: "center",
        flexWrap: "wrap",
        gap: 13,
    },
    selectedCount: {
        fontSize: 12,
        color: COLORS.muted,
        fontWeight: "600",
    },
    promoteButton: {
        flexDirection: "row",
        alignItems: "center",
        gap: 5,
    },
    promoteText: {
        color: COLORS.green,
        fontWeight: "700",
        fontSize: 12,
    },
    bulkDeleteButton: {
        flexDirection: "row",
        alignItems: "center",
        gap: 5,
    },
    memberGrid: {
        flexDirection: "row",
        flexWrap: "wrap",
        gap: 12,
    },
    memberCard: {
        backgroundColor: "#FDFCFB",
        borderRadius: 12,
        borderWidth: 1,
        borderColor: "#EAE5DC",
        padding: 13,
    },
    selectedCard: {
        borderColor: COLORS.teal,
        backgroundColor: "#F4FAF9",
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
        width: 42,
        height: 42,
        borderRadius: 13,
        backgroundColor: COLORS.lightTeal,
        alignItems: "center",
        justifyContent: "center",
    },
    avatarText: {
        color: COLORS.dark,
        fontSize: 13,
        fontWeight: "800",
    },
    memberInfo: {
        flex: 1,
        minWidth: 0,
    },
    memberName: {
        color: COLORS.dark,
        fontWeight: "700",
        fontSize: 13,
    },
    memberEmail: {
        color: COLORS.muted,
        fontSize: 11,
        marginTop: 4,
    },
    iconButton: {
        width: 33,
        height: 33,
        borderRadius: 9,
        backgroundColor: "#F0EEE9",
        alignItems: "center",
        justifyContent: "center",
    },
    memberBottom: {
        flexDirection: "row",
        justifyContent: "space-between",
        alignItems: "center",
        marginTop: 15,
        paddingTop: 12,
        borderTopWidth: 1,
        borderTopColor: "#EEEAE3",
    },
    roleBadge: {
        flexDirection: "row",
        alignItems: "center",
        gap: 5,
        paddingHorizontal: 9,
        paddingVertical: 6,
        borderRadius: 7,
    },
    headBadge: {
        backgroundColor: COLORS.lightGreen,
    },
    memberBadge: {
        backgroundColor: "#EFEEE9",
    },
    roleText: {
        fontSize: 10,
        fontWeight: "700",
    },
    deleteButton: {
        flexDirection: "row",
        alignItems: "center",
        gap: 5,
        padding: 5,
    },
    deleteText: {
        fontSize: 11,
        color: COLORS.coral,
        fontWeight: "700",
    },
    emptyState: {
        alignItems: "center",
        paddingVertical: 45,
    },
    emptyTitle: {
        fontSize: 16,
        fontWeight: "700",
        color: COLORS.dark,
        marginTop: 12,
    },
    emptySubtitle: {
        color: COLORS.muted,
        fontSize: 12,
        marginTop: 6,
        textAlign: "center",
    },
    infoBox: {
        backgroundColor: COLORS.lightTeal,
        borderRadius: 12,
        padding: 16,
        marginTop: 19,
        flexDirection: "row",
        alignItems: "flex-start",
        gap: 11,
    },
    infoIcon: {
        marginTop: 1,
    },
    infoTitle: {
        fontSize: 13,
        fontWeight: "800",
        color: COLORS.dark,
        marginBottom: 5,
    },
    infoText: {
        fontSize: 12,
        color: "#56666A",
        lineHeight: 19,
    },
    modalOverlay: {
        flex: 1,
        backgroundColor: "rgba(25, 32, 37, 0.55)",
        justifyContent: "center",
        alignItems: "center",
        padding: 15,
    },
    modalContent: {
        backgroundColor: COLORS.white,
        padding: 23,
        borderRadius: 17,
        maxWidth: 440,
    },
    modalHeader: {
        flexDirection: "row",
        justifyContent: "space-between",
        alignItems: "flex-start",
        marginBottom: 22,
    },
    modalTitle: {
        fontSize: 20,
        fontWeight: "800",
        color: COLORS.dark,
    },
    modalSubtitle: {
        fontSize: 12,
        color: COLORS.muted,
        marginTop: 5,
    },
    closeButton: {
        padding: 4,
    },
    inputLabel: {
        fontSize: 12,
        fontWeight: "700",
        color: COLORS.dark,
        marginBottom: 8,
        marginTop: 13,
    },
    inputContainer: {
        height: 47,
        borderWidth: 1,
        borderColor: COLORS.border,
        borderRadius: 9,
        paddingHorizontal: 12,
        flexDirection: "row",
        alignItems: "center",
        gap: 10,
    },
    modalInput: {
        flex: 1,
        fontSize: 13,
        color: COLORS.dark,
        outlineStyle: "none",
    },
    errorText: {
        color: "#C45145",
        fontSize: 12,
        marginTop: 10,
    },
    saveButton: {
        backgroundColor: COLORS.dark,
        height: 47,
        borderRadius: 9,
        justifyContent: "center",
        alignItems: "center",
        marginTop: 23,
    },
    saveButtonText: {
        color: COLORS.white,
        fontWeight: "700",
        fontSize: 13,
    },
    cancelButton: {
        height: 43,
        justifyContent: "center",
        alignItems: "center",
        marginTop: 5,
    },
    cancelText: {
        color: COLORS.muted,
        fontSize: 13,
        fontWeight: "600",
    },
    confirmContent: {
        backgroundColor: COLORS.white,
        borderRadius: 17,
        padding: 24,
        alignItems: "center",
        maxWidth: 400,
    },
    confirmIcon: {
        width: 53,
        height: 53,
        borderRadius: 16,
        backgroundColor: COLORS.lightTeal,
        justifyContent: "center",
        alignItems: "center",
        marginBottom: 15,
    },
    confirmTitle: {
        color: COLORS.dark,
        fontSize: 18,
        fontWeight: "800",
        textAlign: "center",
    },
    confirmDescription: {
        color: COLORS.muted,
        fontSize: 12,
        lineHeight: 19,
        textAlign: "center",
        marginTop: 9,
    },
    confirmActions: {
        flexDirection: "row",
        width: "100%",
        gap: 10,
        marginTop: 23,
    },
    confirmCancel: {
        flex: 1,
        height: 44,
        borderRadius: 9,
        backgroundColor: "#F0EEE9",
        justifyContent: "center",
        alignItems: "center",
    },
    confirmButton: {
        flex: 1,
        height: 44,
        borderRadius: 9,
        justifyContent: "center",
        alignItems: "center",
    },
    confirmDelete: {
        backgroundColor: COLORS.coral,
    },
    confirmTransfer: {
        backgroundColor: COLORS.green,
    },
    confirmButtonText: {
        color: COLORS.white,
        fontSize: 13,
        fontWeight: "700",
    },
});
