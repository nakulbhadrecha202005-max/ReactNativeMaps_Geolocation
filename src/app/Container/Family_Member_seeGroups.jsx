// import React, { useEffect, useState } from "react";
// import {
//     View,
//     Text,
//     Image,
//     ActivityIndicator,
//     FlatList,
//     StyleSheet,
//     Platform,
// } from "react-native";
// import { Feather } from "@expo/vector-icons";

// import {
//     doc,
//     getDoc,
//     collection,
//     getDocs,
// } from "firebase/firestore";

// import { db } from "../context/firebase";

// const PALETTE = {
//     canvas: "#F6F3EC",
//     surface: "#FCFBF8",
//     surfaceAlt: "#EFEAE0",
//     border: "#E3DDD2",
//     ink: "#1F1D1A",
//     inkMuted: "#68625A",
//     accent: "#C96442",
//     accentSoft: "#F6E7E1",
//     badgeBg: "#EAE4D9",
// };

// const Family_Member_seeGroups = () => {

//     const [group, setGroup] = useState(null);
//     const [members, setMembers] = useState([]);
//     const [loading, setLoading] = useState(true);

//     // Firebase Group Document ID
//     const groupId = "jnheVfMZg4K2S8fO5sJA";

//     useEffect(() => {
//         fetchGroupData();
//     }, []);

//     const fetchGroupData = async () => {
//         try {

//             // STEP 1: Fetch Group Details
//             const groupRef = doc(db, "groups", groupId);
//             const groupSnap = await getDoc(groupRef);

//             if (groupSnap.exists()) {
//                 setGroup({
//                     id: groupSnap.id,
//                     ...groupSnap.data()
//                 });
//             }

//             // STEP 2: Fetch Group Members
//             const membersRef = collection(
//                 db,
//                 "groups",
//                 groupId,
//                 "members"
//             );

//             const membersSnap = await getDocs(membersRef);

//             // STEP 3: Fetch Each Member Profile
//             const membersList = await Promise.all(
//                 membersSnap.docs.map(async (memberDoc) => {

//                     const uid = memberDoc.id;

//                     const userRef = doc(db, "users", uid);
//                     const userSnap = await getDoc(userRef);

//                     return {
//                         id: uid,
//                         ...memberDoc.data(),
//                         ...(userSnap.exists() ? userSnap.data() : {})
//                     };

//                 })
//             );

//             setMembers(membersList);

//         } catch (error) {
//             console.log("Firebase Error:", error.message);
//         } finally {
//             setLoading(false);
//         }
//     };

//     if (loading) {
//         return (
//             <View style={styles.center}>
//                 <View style={styles.loaderCard}>
//                     <ActivityIndicator size="large" color={PALETTE.accent} />
//                     <Text style={styles.loadingText}>Loading group...</Text>
//                 </View>
//             </View>
//         );
//     }

//     return (
//         <View style={styles.outer}>
//             <View style={styles.container}>

//                 {/* GROUP DETAILS */}
//                 {group && (
//                     <View style={styles.groupCard}>
//                         <View style={styles.groupHeaderRow}>
//                             <View style={styles.groupIconBadge}>
//                                 <Feather name="users" size={17} color={PALETTE.accent} />
//                             </View>
//                             <Text style={styles.eyebrow}>FAMILY CIRCLE</Text>
//                         </View>

//                         <Text style={styles.title}>
//                             {group.groupName}
//                         </Text>

//                         <View style={styles.divider} />

//                         <View style={styles.metaRow}>
//                             <Feather name="award" size={15} color={PALETTE.inkMuted} />
//                             <Text style={styles.metaLabel}>Group Head</Text>
//                             <Text style={styles.metaValue}>{group.headName}</Text>
//                         </View>

//                         <View style={styles.metaRow}>
//                             <Feather name="mail" size={15} color={PALETTE.inkMuted} />
//                             <Text style={styles.metaLabel}>Email</Text>
//                             <Text style={styles.metaValue} numberOfLines={1}>
//                                 {group.headEmail}
//                             </Text>
//                         </View>

//                         <View style={styles.metaRow}>
//                             <Feather name="user-check" size={15} color={PALETTE.inkMuted} />
//                             <Text style={styles.metaLabel}>Members</Text>
//                             <Text style={styles.metaValue}>
//                                 {group.memberCount === "Member" && (
//                                     <Text>{group.memberCount}</Text>
//                                 )}
//                             </Text>
//                         </View>
//                     </View>
//                 )}

//                 {/* MEMBERS LIST */}
//                 <View style={styles.sectionHeader}>
//                     <Text style={styles.heading}>Family Members</Text>
//                     <View style={styles.countPill}>
//                         <Text style={styles.countText}>{members.length}</Text>
//                     </View>
//                 </View>

//                 <FlatList
//                     data={members}
//                     keyExtractor={(item) => item.id}
//                     showsVerticalScrollIndicator={false}
//                     contentContainerStyle={styles.listContent}
//                     renderItem={({ item }) => (
//                         <View style={styles.memberCard}>

//                             {item.photoURL ? (
//                                 <Image
//                                     source={{ uri: item.photoURL }}
//                                     style={styles.avatar}
//                                 />
//                             ) : (
//                                 <View style={styles.avatarPlaceholder}>
//                                     <Text style={styles.avatarInitial}>
//                                         {item.name?.charAt(0)?.toUpperCase() || "?"}
//                                     </Text>
//                                 </View>
//                             )}

//                             <View style={styles.memberInfo}>
//                                 <Text style={styles.memberName} numberOfLines={1}>
//                                     {item.name || "Unknown"}
//                                 </Text>

//                                 <View style={styles.subRow}>
//                                     <Feather name="mail" size={13} color={PALETTE.inkMuted} />
//                                     <Text style={styles.memberEmail} numberOfLines={1}>
//                                         {item.email}
//                                     </Text>
//                                 </View>

//                                 <View style={styles.roleBadge}>
//                                     <Text style={styles.roleText}>
//                                         {item.role || "Member"}
//                                     </Text>
//                                 </View>
//                             </View>

//                         </View>
//                     )}
//                     ListEmptyComponent={
//                         <View style={styles.emptyCard}>
//                             <Feather name="inbox" size={17} color={PALETTE.inkMuted} />
//                             <Text style={styles.emptyText}>No members found.</Text>
//                         </View>
//                     }
//                 />

//             </View>
//         </View>
//     );
// };

// export default Family_Member_seeGroups;

// const styles = StyleSheet.create({
//     outer: {
//         flex: 1,
//         backgroundColor: PALETTE.canvas,
//         paddingVertical: 24,
//         paddingHorizontal: 16,
//     },

//     container: {
//         flex: 1,
//         width: Platform.OS === "web" ? "38%" : "100%",
//         minWidth: 320,
//         maxWidth: 560,
//         alignSelf: "center",
//     },

//     center: {
//         flex: 1,
//         justifyContent: "center",
//         alignItems: "center",
//         backgroundColor: PALETTE.canvas,
//     },

//     loaderCard: {
//         backgroundColor: PALETTE.surface,
//         borderColor: PALETTE.border,
//         borderWidth: 1,
//         borderRadius: 16,
//         paddingVertical: 24,
//         paddingHorizontal: 32,
//         alignItems: "center",
//         gap: 12,
//     },

//     loadingText: {
//         color: PALETTE.inkMuted,
//         fontSize: 14,
//         fontWeight: "500",
//     },

//     groupCard: {
//         backgroundColor: PALETTE.surface,
//         padding: 22,
//         borderRadius: 18,
//         marginBottom: 22,
//         borderWidth: 1,
//         borderColor: PALETTE.border,
//     },

//     groupHeaderRow: {
//         flexDirection: "row",
//         alignItems: "center",
//         gap: 8,
//         marginBottom: 10,
//     },

//     groupIconBadge: {
//         width: 32,
//         height: 32,
//         borderRadius: 10,
//         backgroundColor: PALETTE.accentSoft,
//         alignItems: "center",
//         justifyContent: "center",
//     },

//     eyebrow: {
//         fontSize: 11,
//         fontWeight: "600",
//         letterSpacing: 1.1,
//         color: PALETTE.accent,
//     },

//     title: {
//         fontSize: 22,
//         fontWeight: "600",
//         color: PALETTE.ink,
//         letterSpacing: -0.3,
//     },

//     divider: {
//         height: 1,
//         backgroundColor: PALETTE.border,
//         marginVertical: 14,
//     },

//     metaRow: {
//         flexDirection: "row",
//         alignItems: "center",
//         gap: 8,
//         paddingVertical: 5,
//     },

//     metaLabel: {
//         fontSize: 13,
//         color: PALETTE.inkMuted,
//         minWidth: 86,
//     },

//     metaValue: {
//         flex: 1,
//         fontSize: 13.5,
//         fontWeight: "500",
//         color: PALETTE.ink,
//     },

//     sectionHeader: {
//         flexDirection: "row",
//         alignItems: "center",
//         justifyContent: "space-between",
//         marginBottom: 12,
//     },

//     heading: {
//         fontSize: 16,
//         fontWeight: "600",
//         color: PALETTE.ink,
//         letterSpacing: -0.2,
//     },

//     countPill: {
//         backgroundColor: PALETTE.badgeBg,
//         paddingHorizontal: 10,
//         paddingVertical: 3,
//         borderRadius: 999,
//     },

//     countText: {
//         fontSize: 12,
//         fontWeight: "600",
//         color: PALETTE.inkMuted,
//     },

//     listContent: {
//         paddingBottom: 24,
//     },

//     memberCard: {
//         flexDirection: "row",
//         alignItems: "center",
//         backgroundColor: PALETTE.surface,
//         padding: 14,
//         borderRadius: 16,
//         marginBottom: 10,
//         gap: 14,
//         borderWidth: 1,
//         borderColor: PALETTE.border,
//     },

//     avatar: {
//         width: 48,
//         height: 48,
//         borderRadius: 24,
//         borderWidth: 1,
//         borderColor: PALETTE.border,
//     },

//     avatarPlaceholder: {
//         width: 48,
//         height: 48,
//         borderRadius: 24,
//         backgroundColor: PALETTE.accentSoft,
//         borderWidth: 1,
//         borderColor: "#E8C6BA",
//         justifyContent: "center",
//         alignItems: "center",
//     },

//     avatarInitial: {
//         fontSize: 17,
//         fontWeight: "600",
//         color: PALETTE.accent,
//     },

//     memberInfo: {
//         flex: 1,
//         gap: 4,
//     },

//     memberName: {
//         fontSize: 15,
//         fontWeight: "600",
//         color: PALETTE.ink,
//     },

//     subRow: {
//         flexDirection: "row",
//         alignItems: "center",
//         gap: 6,
//     },

//     memberEmail: {
//         flex: 1,
//         fontSize: 13,
//         color: PALETTE.inkMuted,
//     },

//     roleBadge: {
//         alignSelf: "flex-start",
//         marginTop: 4,
//         backgroundColor: PALETTE.surfaceAlt,
//         paddingHorizontal: 9,
//         paddingVertical: 3,
//         borderRadius: 8,
//     },

//     roleText: {
//         fontSize: 11.5,
//         fontWeight: "500",
//         color: PALETTE.inkMuted,
//     },

//     emptyCard: {
//         backgroundColor: PALETTE.surface,
//         borderColor: PALETTE.border,
//         borderWidth: 1,
//         borderRadius: 16,
//         padding: 24,
//         alignItems: "center",
//         justifyContent: "center",
//         flexDirection: "row",
//         gap: 8,
//     },

//     emptyText: {
//         fontSize: 14,
//         color: PALETTE.inkMuted,
//     },
// });