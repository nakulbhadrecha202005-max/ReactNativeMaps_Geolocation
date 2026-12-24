
// import { Feather, Ionicons } from "@expo/vector-icons";
// import { onAuthStateChanged } from "firebase/auth";
// import { addDoc, collection, doc, getDocs, query, serverTimestamp, updateDoc, where } from "firebase/firestore";
// import { useCallback, useEffect, useMemo, useRef, useState } from "react";
// import { ActivityIndicator, PanResponder, Platform, ScrollView, StyleSheet, Text, TextInput, TouchableOpacity, View, useWindowDimensions } from "react-native";
// import { auth, db } from "../../context/firebase";

// const Maps = Platform.OS !== "web" ? require("react-native-maps") : null;
// const MapView = Maps?.default;
// const Marker = Maps?.Marker;
// const Polyline = Maps?.Polyline;

// const PALETTE = {
//     accent: "#FF5722",
//     dark: "#303841",
//     teal: "#76ABAE",
//     canvas: "#EFE8DD",
//     surface: "#F7F3EC",
//     white: "#FFFFFF",
//     blueRoute: "#1A73E8",
//     border: "rgba(48,56,65,0.16)",
//     muted: "rgba(48,56,65,0.68)",
//     tealTint: "rgba(118,171,174,0.18)",
//     accentTint: "rgba(255,87,34,0.14)",
// };

// const DEFAULT_START = {
//     label: "Porbandar",
//     latitude: 21.6417,
//     longitude: 69.6293,
// };

// const DEFAULT_END = {
//     label: "Ranavav",
//     latitude: 21.6855,
//     longitude: 69.7443,
// };

// export default function Assign_Member_Route() {
//     const { width, height: screenHeight } = useWindowDimensions();
//     const isDesktop = width >= 900;

//     const nativeMapRef = useRef(null);
//     const webIframeRef = useRef(null);
//     const searchController = useRef(null);

//     const [currentUser, setCurrentUser] = useState(null);
//     const [authLoading, setAuthLoading] = useState(true);

//     const [groups, setGroups] = useState([]);
//     const [selectedGroupId, setSelectedGroupId] = useState(null);

//     const [members, setMembers] = useState([]);
//     const [selectedMemberId, setSelectedMemberId] = useState(null);

//     const [pickup, setPickup] = useState(DEFAULT_START);
//     const [drop, setDrop] = useState(DEFAULT_END);

//     const [pickupQuery, setPickupQuery] = useState(DEFAULT_START.label);
//     const [dropQuery, setDropQuery] = useState(DEFAULT_END.label);

//     const [searchResults, setSearchResults] = useState([]);
//     const [activeSearchField, setActiveSearchField] = useState(null);
//     const [searching, setSearching] = useState(false);

//     const [pickMode, setPickMode] = useState("pickup");

//     const [routeTitle, setRouteTitle] = useState("");
//     const [routeCoords, setRouteCoords] = useState([]);
//     const [routeInfo, setRouteInfo] = useState(null);

//     const [loadingRoute, setLoadingRoute] = useState(false);
//     const [saving, setSaving] = useState(false);
//     const [statusMsg, setStatusMsg] = useState(null);

//     const [sheetHeight, setSheetHeight] = useState(190);
//     const sheetHeightRef = useRef(190);

//     const selectedMember = useMemo(
//         () =>
//             members.find((m) => (m.uid || m.id) === selectedMemberId) || null,
//         [members, selectedMemberId]
//     );

//     const snapSheet = useCallback((value) => {
//         const next = Math.max(150, Math.min(screenHeight * 0.88, value));
//         sheetHeightRef.current = next;
//         setSheetHeight(next);
//     }, [screenHeight]);

//     const sheetPanResponder = useMemo(
//         () =>
//             PanResponder.create({
//                 onStartShouldSetPanResponder: () => false,
//                 onMoveShouldSetPanResponder: (_, gesture) =>
//                     Math.abs(gesture.dy) > 7 && Math.abs(gesture.dy) > Math.abs(gesture.dx),

//                 onPanResponderMove: (_, gesture) => {
//                     const next = Math.max(
//                         150,
//                         Math.min(screenHeight * 0.88, sheetHeightRef.current - gesture.dy)
//                     );
//                     setSheetHeight(next);
//                 },

//                 onPanResponderRelease: (_, gesture) => {
//                     const current = sheetHeightRef.current - gesture.dy;

//                     if (gesture.dy < -45) {
//                         snapSheet(screenHeight * 0.88);
//                     } else if (gesture.dy > 45) {
//                         snapSheet(190);
//                     } else if (current > screenHeight * 0.58) {
//                         snapSheet(screenHeight * 0.88);
//                     } else {
//                         snapSheet(screenHeight * 0.48);
//                     }
//                 },
//             }),
//         [screenHeight, snapSheet]
//     );

//     // Authentication
//     useEffect(() => {
//         const unsub = onAuthStateChanged(auth, (user) => {
//             setCurrentUser(user || null);
//             setAuthLoading(false);
//         });

//         return unsub;
//     }, []);

//     // Load groups
//     useEffect(() => {
//         if (!currentUser?.uid) {
//             setGroups([]);
//             setSelectedGroupId(null);
//             return;
//         }

//         (async () => {
//             try {
//                 const q = query(
//                     collection(db, "groups"),
//                     where("headUid", "==", currentUser.uid)
//                 );

//                 const snap = await getDocs(q);
//                 const list = snap.docs.map((d) => ({
//                     id: d.id,
//                     ...d.data(),
//                 }));

//                 setGroups(list);

//                 setSelectedGroupId((prev) =>
//                     prev && list.some((g) => g.id === prev)
//                         ? prev
//                         : list[0]?.id || null
//                 );
//             } catch (e) {
//                 console.log("Groups load error:", e);
//             }
//         })();
//     }, [currentUser?.uid]);

//     // Load members
//     useEffect(() => {
//         if (!selectedGroupId) {
//             setMembers([]);
//             setSelectedMemberId(null);
//             return;
//         }

//         (async () => {
//             try {
//                 const snap = await getDocs(
//                     collection(db, "groups", selectedGroupId, "members")
//                 );

//                 const list = snap.docs.map((d) => ({
//                     id: d.id,
//                     ...d.data(),
//                 }));

//                 setMembers(list);

//                 const firstNonHead =
//                     list.find((m) => m.role !== "Group Head") || list[0] || null;

//                 setSelectedMemberId(
//                     firstNonHead ? firstNonHead.uid || firstNonHead.id : null
//                 );
//             } catch (e) {
//                 console.log("Members load error:", e);
//             }
//         })();
//     }, [selectedGroupId]);

//     // Calculate road route
//     useEffect(() => {
//         let cancelled = false;

//         (async () => {
//             try {
//                 setLoadingRoute(true);

//                 const url = `https://router.project-osrm.org/route/v1/driving/${pickup.longitude},${pickup.latitude};${drop.longitude},${drop.latitude}?overview=full&geometries=geojson`;

//                 const res = await fetch(url);
//                 const data = await res.json();

//                 if (cancelled) return;

//                 if (data.routes?.length > 0) {
//                     const r = data.routes[0];

//                     const coords = r.geometry.coordinates.map(([lng, lat]) => ({
//                         latitude: lat,
//                         longitude: lng,
//                     }));

//                     setRouteCoords(coords);

//                     setRouteInfo({
//                         km: Number((r.distance / 1000).toFixed(1)),
//                         min: Math.max(1, Math.round(r.duration / 60)),
//                         meters: Math.round(r.distance),
//                         seconds: Math.round(r.duration),
//                     });
//                 } else {
//                     setRouteCoords([]);
//                     setRouteInfo(null);
//                 }
//             } catch (e) {
//                 console.log("OSRM route error:", e);
//             } finally {
//                 if (!cancelled) setLoadingRoute(false);
//             }
//         })();

//         return () => {
//             cancelled = true;
//         };
//     }, [
//         pickup.latitude,
//         pickup.longitude,
//         drop.latitude,
//         drop.longitude,
//     ]);

//     // Debounced place search
//     const searchPlaces = (text, field) => {
//         setActiveSearchField(field);

//         if (field === "pickup") {
//             setPickupQuery(text);
//         } else {
//             setDropQuery(text);
//         }
//     };

//     useEffect(() => {
//         if (!activeSearchField) return;

//         const text =
//             activeSearchField === "pickup" ? pickupQuery : dropQuery;

//         if (text.trim().length < 2) {
//             searchController.current?.abort();
//             setSearchResults([]);
//             setSearching(false);
//             return;
//         }

//         const timer = setTimeout(async () => {
//             searchController.current?.abort();

//             const controller = new AbortController();
//             searchController.current = controller;

//             try {
//                 setSearching(true);
//                 setSearchResults([]);

//                 const url =
//                     `https://nominatim.openstreetmap.org/search?` +
//                     `format=jsonv2&addressdetails=1&namedetails=1&limit=7&countrycodes=in&q=${encodeURIComponent(text.trim())}`;

//                 const res = await fetch(url, {
//                     signal: controller.signal,
//                     headers: {
//                         "Accept-Language": "en",
//                     },
//                 });

//                 const data = await res.json();

//                 if (!controller.signal.aborted) {
//                     setSearchResults(Array.isArray(data) ? data : []);
//                 }
//             } catch (e) {
//                 if (e.name !== "AbortError") {
//                     console.log("Search error:", e);
//                 }
//             } finally {
//                 if (!controller.signal.aborted) {
//                     setSearching(false);
//                 }
//             }
//         }, 500);

//         return () => {
//             clearTimeout(timer);
//         };
//     }, [pickupQuery, dropQuery, activeSearchField]);

//     // Reverse geocode map coordinates
//     const reverseGeocode = useCallback(async (lat, lng) => {
//         try {
//             const res = await fetch(
//                 `https://nominatim.openstreetmap.org/reverse?format=json&lat=${lat}&lon=${lng}`,
//                 {
//                     headers: {
//                         "Accept-Language": "en",
//                     },
//                 }
//             );

//             const data = await res.json();

//             const address = data?.address || {};

//             return (
//                 address.suburb ||
//                 address.village ||
//                 address.town ||
//                 address.city ||
//                 data?.display_name?.split(",")?.[0] ||
//                 `${lat.toFixed(4)}, ${lng.toFixed(4)}`
//             );
//         } catch {
//             return `${lat.toFixed(4)}, ${lng.toFixed(4)}`;
//         }
//     }, []);

//     const applyMapCoordinate = useCallback(
//         async (mode, lat, lng) => {
//             const label = await reverseGeocode(lat, lng);

//             const point = {
//                 label,
//                 latitude: lat,
//                 longitude: lng,
//             };

//             if (mode === "pickup") {
//                 setPickup(point);
//                 setPickupQuery(label);
//             } else {
//                 setDrop(point);
//                 setDropQuery(label);
//             }

//             setActiveSearchField(null);
//             setSearchResults([]);
//         },
//         [reverseGeocode]
//     );

//     // Select search result
//     const selectSearchPlace = (item) => {
//         const address = item.address || {};

//         const point = {
//             label: [
//                 item.name || address.road || address.suburb || item.display_name.split(",")[0],
//                 address.city || address.town || address.village || address.county,
//                 address.state,
//             ]
//                 .filter(Boolean)
//                 .filter((v, i, a) => a.indexOf(v) === i)
//                 .join(", "),
//             latitude: parseFloat(item.lat),
//             longitude: parseFloat(item.lon),
//         };

//         if (activeSearchField === "pickup") {
//             setPickup(point);
//             setPickupQuery(point.label);
//         } else {
//             setDrop(point);
//             setDropQuery(point.label);
//         }

//         setSearchResults([]);
//         setActiveSearchField(null);
//         searchController.current?.abort();

//         if (Platform.OS !== "web" && nativeMapRef.current) {
//             nativeMapRef.current.animateToRegion(
//                 {
//                     latitude: point.latitude,
//                     longitude: point.longitude,
//                     latitudeDelta: 0.12,
//                     longitudeDelta: 0.12,
//                 },
//                 450
//             );
//         }

//         if (!isDesktop) {
//             snapSheet(190);
//         }
//     };

//     // Web map marker click
//     useEffect(() => {
//         if (Platform.OS !== "web") return;

//         const onMessage = (event) => {
//             const msg = event?.data;

//             if (!msg || msg.type !== "MAP_PICK") return;

//             applyMapCoordinate(msg.mode, msg.lat, msg.lng);
//         };

//         window.addEventListener("message", onMessage);

//         return () => {
//             window.removeEventListener("message", onMessage);
//         };
//     }, [applyMapCoordinate]);

//     const swapLocations = () => {
//         const oldPickup = pickup;
//         const oldDrop = drop;

//         setPickup(oldDrop);
//         setDrop(oldPickup);

//         setPickupQuery(oldDrop.label);
//         setDropQuery(oldPickup.label);

//         setActiveSearchField(null);
//         setSearchResults([]);
//     };

//     // Save route
//     const handleAssignRoute = async () => {
//         if (!currentUser || !selectedGroupId || !selectedMember) {
//             setStatusMsg({
//                 type: "error",
//                 text: "Please select a group and a family member first.",
//             });
//             return;
//         }

//         try {
//             setSaving(true);
//             setStatusMsg(null);

//             const memberUid = selectedMember.uid || selectedMember.id;

//             const title =
//                 routeTitle.trim() || `${pickup.label} → ${drop.label}`;

//             const routePayload = {
//                 groupId: selectedGroupId,
//                 assignedByUid: currentUser.uid,
//                 memberUid,
//                 memberDocId: selectedMember.id,
//                 memberName: selectedMember.name || selectedMember.email || "Member",
//                 memberEmail: selectedMember.email || "",
//                 title,
//                 pickup,
//                 drop,
//                 distanceKm: routeInfo?.km ?? null,
//                 durationMin: routeInfo?.min ?? null,
//                 polylineCoords: routeCoords,
//                 status: "assigned",
//                 createdAt: serverTimestamp(),
//                 updatedAt: serverTimestamp(),
//             };

//             const routeDocRef = await addDoc(
//                 collection(db, "groups", selectedGroupId, "routes"),
//                 routePayload
//             );

//             await updateDoc(
//                 doc(db, "groups", selectedGroupId, "members", selectedMember.id),
//                 {
//                     activeRouteId: routeDocRef.id,
//                     activeRoute: {
//                         routeId: routeDocRef.id,
//                         title,
//                         pickupLabel: pickup.label,
//                         dropLabel: drop.label,
//                         distanceKm: routeInfo?.km ?? null,
//                         durationMin: routeInfo?.min ?? null,
//                         status: "assigned",
//                         assignedAt: serverTimestamp(),
//                     },
//                 }
//             );

//             setStatusMsg({
//                 type: "success",
//                 text: `Route "${title}" assigned to ${selectedMember.name || "member"}!`,
//             });
//         } catch (e) {
//             console.log("Save route error:", e);

//             setStatusMsg({
//                 type: "error",
//                 text: e.message || "Could not save route to Firebase.",
//             });
//         } finally {
//             setSaving(false);
//         }
//     };

//     // Leaflet map HTML
//     const leafletPoly = JSON.stringify(
//         routeCoords.map((c) => [c.latitude, c.longitude])
//     );

//     const webMapHtml = `
//   <!DOCTYPE html>
//   <html>
//   <head>
//   <meta name="viewport" content="width=device-width, initial-scale=1.0" />
//   <link rel="stylesheet" href="https://unpkg.com/leaflet@1.9.4/dist/leaflet.css" />
//   <script src="https://unpkg.com/leaflet@1.9.4/dist/leaflet.js"></script>
//   <style>
//   html,body,#map{height:100%;width:100%;margin:0;padding:0}
//   .mode-banner{
//     position:fixed;
//     bottom:14px;
//     left:50%;
//     transform:translateX(-50%);
//     z-index:999;
//     background:#303841;
//     color:#EFE8DD;
//     padding:8px 14px;
//     border-radius:999px;
//     font:600 12px sans-serif;
//     white-space:nowrap;
//   }
//   </style>
//   </head>
//   <body>
//   <div id="map"></div>
//   <div class="mode-banner">
//   Tap map to set ${pickMode === "pickup" ? "START (Green)" : "END (Red)"}
//   </div>
//   <script>
//   const map=L.map('map').setView(
//     [${pickup.latitude},${pickup.longitude}],12
//   );

//   L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png',{
//     attribution:'© OpenStreetMap'
//   }).addTo(map);

//   L.circleMarker([${pickup.latitude},${pickup.longitude}],{
//     radius:9,color:'#fff',weight:2.5,
//     fillColor:'#16A34A',fillOpacity:1
//   }).addTo(map).bindPopup('Start');

//   L.circleMarker([${drop.latitude},${drop.longitude}],{
//     radius:9,color:'#fff',weight:2.5,
//     fillColor:'#FF5722',fillOpacity:1
//   }).addTo(map).bindPopup('End');

//   const polyCoords=${leafletPoly};

//   if(polyCoords.length>0){
//     const line=L.polyline(polyCoords,{
//       color:'#1A73E8',weight:5
//     }).addTo(map);

//     map.fitBounds(line.getBounds(),{
//       padding:[50,50]
//     });
//   }

//   map.on('click',function(e){
//     window.parent.postMessage({
//       type:'MAP_PICK',
//       mode:'${pickMode}',
//       lat:e.latlng.lat,
//       lng:e.latlng.lng
//     },'*');
//   });
//   </script>
//   </body>
//   </html>
//   `;

//     // Shared form content
//     const renderRouteForm = () => (
//         <>
//             {groups.length > 0 && (
//                 <>
//                     <Text style={styles.label}>Select Group</Text>

//                     <ScrollView
//                         horizontal
//                         showsHorizontalScrollIndicator={false}
//                         style={styles.rowScroll}
//                     >
//                         {groups.map((g) => {
//                             const active = g.id === selectedGroupId;

//                             return (
//                                 <TouchableOpacity
//                                     key={g.id}
//                                     onPress={() => setSelectedGroupId(g.id)}
//                                     style={[
//                                         styles.chip,
//                                         active && styles.chipActive,
//                                     ]}
//                                 >
//                                     <Text
//                                         style={[
//                                             styles.chipText,
//                                             active && styles.chipTextActive,
//                                         ]}
//                                     >
//                                         {g.groupName || "Group"}
//                                     </Text>
//                                 </TouchableOpacity>
//                             );
//                         })}
//                     </ScrollView>
//                 </>
//             )}

//             <Text style={styles.label}>Select Member</Text>

//             <ScrollView
//                 horizontal
//                 showsHorizontalScrollIndicator={false}
//                 style={styles.rowScroll}
//             >
//                 {members.map((m) => {
//                     const id = m.uid || m.id;
//                     const active = id === selectedMemberId;

//                     return (
//                         <TouchableOpacity
//                             key={m.id}
//                             onPress={() => setSelectedMemberId(id)}
//                             style={[
//                                 styles.chip,
//                                 active && styles.memberChipActive,
//                             ]}
//                         >
//                             <Feather
//                                 name="user"
//                                 size={13}
//                                 color={active ? PALETTE.white : PALETTE.dark}
//                             />

//                             <Text
//                                 style={[
//                                     styles.chipText,
//                                     active && styles.chipTextActive,
//                                 ]}
//                             >
//                                 {m.name || m.email || "Member"}
//                             </Text>
//                         </TouchableOpacity>
//                     );
//                 })}
//             </ScrollView>

//             <View style={styles.routeCard}>
//                 <View style={styles.inputRow}>
//                     <View
//                         style={[
//                             styles.dot,
//                             { backgroundColor: "#16A34A" },
//                         ]}
//                     />

//                     <TextInput
//                         value={pickupQuery}
//                         onChangeText={(t) => searchPlaces(t, "pickup")}
//                         onFocus={() => {
//                             setActiveSearchField("pickup");
//                             setPickMode("pickup");
//                             if (!isDesktop) snapSheet(screenHeight * 0.88);
//                         }}
//                         placeholder="Starting position..."
//                         placeholderTextColor={PALETTE.muted}
//                         style={styles.input}
//                     />

//                     <TouchableOpacity
//                         onPress={() => {
//                             setPickMode("pickup");
//                             setActiveSearchField("pickup");
//                             if (!isDesktop) snapSheet(screenHeight * 0.88);
//                         }}
//                         style={[
//                             styles.pinBtn,
//                             pickMode === "pickup" && styles.pinBtnStartActive,
//                         ]}
//                     >
//                         <Ionicons
//                             name="location"
//                             size={16}
//                             color={
//                                 pickMode === "pickup" ? PALETTE.white : PALETTE.dark
//                             }
//                         />
//                     </TouchableOpacity>
//                 </View>

//                 <View style={styles.dividerRow}>
//                     <View style={styles.hairline} />

//                     <TouchableOpacity
//                         onPress={swapLocations}
//                         style={styles.swapBtn}
//                     >
//                         <Feather
//                             name="repeat"
//                             size={14}
//                             color={PALETTE.dark}
//                         />
//                     </TouchableOpacity>
//                 </View>

//                 <View style={styles.inputRow}>
//                     <View
//                         style={[
//                             styles.dot,
//                             { backgroundColor: PALETTE.accent },
//                         ]}
//                     />

//                     <TextInput
//                         value={dropQuery}
//                         onChangeText={(t) => searchPlaces(t, "drop")}
//                         onFocus={() => {
//                             setActiveSearchField("drop");
//                             setPickMode("drop");
//                             if (!isDesktop) snapSheet(screenHeight * 0.88);
//                         }}
//                         placeholder="Ending destination..."
//                         placeholderTextColor={PALETTE.muted}
//                         style={styles.input}
//                     />

//                     <TouchableOpacity
//                         onPress={() => {
//                             setPickMode("drop");
//                             setActiveSearchField("drop");
//                             if (!isDesktop) snapSheet(screenHeight * 0.88);
//                         }}
//                         style={[
//                             styles.pinBtn,
//                             pickMode === "drop" && styles.pinBtnEndActive,
//                         ]}
//                     >
//                         <Ionicons
//                             name="flag"
//                             size={16}
//                             color={
//                                 pickMode === "drop" ? PALETTE.white : PALETTE.dark
//                             }
//                         />
//                     </TouchableOpacity>
//                 </View>
//             </View>

//             {(searching || searchResults.length > 0) &&
//                 activeSearchField && (
//                     <View style={styles.dropdown}>
//                         {searching ? (
//                             <ActivityIndicator
//                                 size="small"
//                                 color={PALETTE.teal}
//                                 style={{ padding: 14 }}
//                             />
//                         ) : (
//                             searchResults.map((item) => (
//                                 <TouchableOpacity
//                                     key={item.place_id}
//                                     onPress={() => selectSearchPlace(item)}
//                                     style={styles.dropdownItem}
//                                 >
//                                     <Ionicons
//                                         name="location-outline"
//                                         size={18}
//                                         color={PALETTE.teal}
//                                     />

//                                     <View style={{ flex: 1 }}>
//                                         <Text style={styles.dropdownTitle}>
//                                             {item.name || item.display_name.split(",")[0]}
//                                         </Text>

//                                         <Text
//                                             numberOfLines={2}
//                                             style={styles.dropdownText}
//                                         >
//                                             {item.display_name}
//                                         </Text>
//                                     </View>
//                                 </TouchableOpacity>
//                             ))
//                         )}
//                     </View>
//                 )}

//             {activeSearchField && !searching && searchResults.length === 0 && (
//                 <Text style={styles.noResults}>
//                     Type a location name to search.
//                 </Text>
//             )}

//             <Text style={styles.label}>Select Map Tap Mode</Text>

//             <View style={styles.modeSwitch}>
//                 <TouchableOpacity
//                     onPress={() => setPickMode("pickup")}
//                     style={[
//                         styles.modeBtn,
//                         pickMode === "pickup" && {
//                             backgroundColor: "#16A34A",
//                         },
//                     ]}
//                 >
//                     <Text
//                         style={[
//                             styles.modeText,
//                             pickMode === "pickup" && {
//                                 color: PALETTE.white,
//                             },
//                         ]}
//                     >
//                         Map Tap → Start
//                     </Text>
//                 </TouchableOpacity>

//                 <TouchableOpacity
//                     onPress={() => setPickMode("drop")}
//                     style={[
//                         styles.modeBtn,
//                         pickMode === "drop" && {
//                             backgroundColor: PALETTE.accent,
//                         },
//                     ]}
//                 >
//                     <Text
//                         style={[
//                             styles.modeText,
//                             pickMode === "drop" && {
//                                 color: PALETTE.white,
//                             },
//                         ]}
//                     >
//                         Map Tap → End
//                     </Text>
//                 </TouchableOpacity>
//             </View>

//             <Text style={styles.label}>Route Name</Text>

//             <TextInput
//                 value={routeTitle}
//                 onChangeText={setRouteTitle}
//                 placeholder="Optional route name"
//                 placeholderTextColor={PALETTE.muted}
//                 style={styles.titleInput}
//             />

//             <View style={styles.summaryBox}>
//                 {loadingRoute ? (
//                     <ActivityIndicator
//                         size="small"
//                         color={PALETTE.blueRoute}
//                     />
//                 ) : (
//                     <View style={styles.summaryContent}>
//                         <Ionicons
//                             name="navigate"
//                             size={18}
//                             color={PALETTE.blueRoute}
//                         />

//                         <Text style={styles.summaryText}>
//                             {routeInfo
//                                 ? `${routeInfo.km} km · ~${routeInfo.min} min`
//                                 : "Route information unavailable"}
//                         </Text>
//                     </View>
//                 )}
//             </View>

//             {statusMsg && (
//                 <View
//                     style={[
//                         styles.statusBanner,
//                         statusMsg.type === "error"
//                             ? styles.statusError
//                             : styles.statusSuccess,
//                     ]}
//                 >
//                     <Text style={styles.statusText}>
//                         {statusMsg.text}
//                     </Text>
//                 </View>
//             )}

//             <TouchableOpacity
//                 disabled={saving}
//                 onPress={handleAssignRoute}
//                 style={[
//                     styles.saveBtn,
//                     saving && { opacity: 0.65 },
//                 ]}
//             >
//                 {saving ? (
//                     <ActivityIndicator color={PALETTE.white} />
//                 ) : (
//                     <>
//                         <Feather
//                             name="check-circle"
//                             size={18}
//                             color={PALETTE.white}
//                         />

//                         <Text style={styles.saveBtnText}>
//                             Assign & Save Route
//                         </Text>
//                     </>
//                 )}
//             </TouchableOpacity>
//         </>
//     );

//     if (authLoading) {
//         return (
//             <View style={styles.center}>
//                 <ActivityIndicator
//                     size="large"
//                     color={PALETTE.accent}
//                 />
//             </View>
//         );
//     }

//     return (
//         <View style={styles.root}>
//             {/* FULL SCREEN MAP */}

//             <View style={styles.mapWrap}>
//                 {routeInfo && (
//                     <View style={styles.floatingBadge}>
//                         <Text
//                             numberOfLines={1}
//                             style={styles.floatingText}
//                         >
//                             {pickup.label} → {drop.label} · {routeInfo.km} km
//                         </Text>
//                     </View>
//                 )}

//                 {Platform.OS === "web" ? (
//                     <iframe
//                         ref={webIframeRef}
//                         title="AssignRouteMap"
//                         srcDoc={webMapHtml}
//                         style={{
//                             width: "100%",
//                             height: "100%",
//                             border: "none",
//                         }}
//                     />
//                 ) : (
//                     <MapView
//                         ref={nativeMapRef}
//                         style={styles.map}
//                         initialRegion={{
//                             latitude: pickup.latitude,
//                             longitude: pickup.longitude,
//                             latitudeDelta: 0.16,
//                             longitudeDelta: 0.16,
//                         }}
//                         onPress={(e) => {
//                             const { latitude, longitude } =
//                                 e.nativeEvent.coordinate;

//                             applyMapCoordinate(
//                                 pickMode,
//                                 latitude,
//                                 longitude
//                             );
//                         }}
//                     >
//                         <Marker
//                             coordinate={pickup}
//                             title="Start"
//                             description={pickup.label}
//                             pinColor="green"
//                         />

//                         <Marker
//                             coordinate={drop}
//                             title="End"
//                             description={drop.label}
//                             pinColor="red"
//                         />

//                         {routeCoords.length > 0 && (
//                             <Polyline
//                                 coordinates={routeCoords}
//                                 strokeColor={PALETTE.blueRoute}
//                                 strokeWidth={5}
//                             />
//                         )}
//                     </MapView>
//                 )}
//             </View>

//             {/* MOBILE BOTTOM SHEET */}

//             {!isDesktop && (
//                 <View
//                     style={[
//                         styles.mobileSheet,
//                         { height: sheetHeight },
//                     ]}
//                 >
//                     <View
//                         {...sheetPanResponder.panHandlers}
//                         style={styles.dragArea}
//                     >
//                         <View style={styles.dragHandle} />

//                         <View style={styles.sheetHeader}>
//                             <View style={{ flex: 1 }}>
//                                 <Text style={styles.sheetHeading}>
//                                     Assign Route
//                                 </Text>

//                                 <Text style={styles.sheetSubtitle}>
//                                     Select locations and assign member
//                                 </Text>
//                             </View>

//                             <TouchableOpacity
//                                 onPress={() =>
//                                     snapSheet(
//                                         sheetHeight > screenHeight * 0.5
//                                             ? 190
//                                             : screenHeight * 0.88
//                                     )
//                                 }
//                                 style={styles.expandBtn}
//                             >
//                                 <Feather
//                                     name={
//                                         sheetHeight > screenHeight * 0.5
//                                             ? "chevron-down"
//                                             : "chevron-up"
//                                     }
//                                     size={22}
//                                     color={PALETTE.dark}
//                                 />
//                             </TouchableOpacity>
//                         </View>
//                     </View>

//                     <ScrollView
//                         style={{ flex: 1 }}
//                         contentContainerStyle={styles.panelContent}
//                         keyboardShouldPersistTaps="handled"
//                         nestedScrollEnabled
//                         showsVerticalScrollIndicator={false}
//                     >
//                         {renderRouteForm()}
//                     </ScrollView>
//                 </View>
//             )}

//             {/* DESKTOP LEFT PANEL */}

//             {isDesktop && (
//                 <View style={styles.desktopPanel}>
//                     <View style={styles.desktopHeader}>
//                         <Ionicons
//                             name="navigate-circle"
//                             size={26}
//                             color={PALETTE.accent}
//                         />

//                         <View>
//                             <Text style={styles.sheetHeading}>
//                                 Assign Route
//                             </Text>

//                             <Text style={styles.sheetSubtitle}>
//                                 Search or tap map to set locations
//                             </Text>
//                         </View>
//                     </View>

//                     <ScrollView
//                         style={{ flex: 1 }}
//                         contentContainerStyle={styles.panelContent}
//                         keyboardShouldPersistTaps="handled"
//                         showsVerticalScrollIndicator={false}
//                     >
//                         {renderRouteForm()}
//                     </ScrollView>
//                 </View>
//             )}
//         </View>
//     );
// }

// const styles = StyleSheet.create({
//     root: {
//         flex: 1,
//         backgroundColor: PALETTE.canvas,
//         overflow: "hidden",
//     },

//     center: {
//         flex: 1,
//         justifyContent: "center",
//         alignItems: "center",
//     },

//     mapWrap: {
//         ...StyleSheet.absoluteFillObject,
//         zIndex: 1,
//     },

//     map: {
//         width: "100%",
//         height: "100%",
//     },

//     mobileSheet: {
//         position: "absolute",
//         bottom: 0,
//         left: 0,
//         right: 0,
//         zIndex: 20,
//         backgroundColor: PALETTE.surface,
//         borderTopLeftRadius: 22,
//         borderTopRightRadius: 22,
//         borderWidth: 1,
//         borderColor: PALETTE.border,
//         overflow: "hidden",
//         elevation: 15,
//         shadowColor: "#000",
//         shadowOpacity: 0.16,
//         shadowRadius: 12,
//         shadowOffset: {
//             width: 0,
//             height: -4,
//         },
//     },

//     dragArea: {
//         paddingTop: 10,
//         paddingHorizontal: 16,
//         paddingBottom: 12,
//         backgroundColor: PALETTE.surface,
//     },

//     dragHandle: {
//         width: 42,
//         height: 5,
//         borderRadius: 10,
//         backgroundColor: "#A8A8A8",
//         alignSelf: "center",
//         marginBottom: 12,
//     },

//     sheetHeader: {
//         flexDirection: "row",
//         alignItems: "center",
//     },

//     sheetHeading: {
//         fontSize: 18,
//         fontWeight: "700",
//         color: PALETTE.dark,
//     },

//     sheetSubtitle: {
//         fontSize: 12,
//         color: PALETTE.muted,
//         marginTop: 3,
//     },

//     expandBtn: {
//         width: 38,
//         height: 38,
//         borderRadius: 19,
//         backgroundColor: PALETTE.canvas,
//         alignItems: "center",
//         justifyContent: "center",
//     },

//     desktopPanel: {
//         position: "absolute",
//         left: 0,
//         top: 0,
//         bottom: 0,
//         width: 390,
//         zIndex: 20,
//         backgroundColor: PALETTE.surface,
//         borderRightWidth: 1,
//         borderColor: PALETTE.border,
//     },

//     desktopHeader: {
//         flexDirection: "row",
//         alignItems: "center",
//         gap: 10,
//         padding: 16,
//         borderBottomWidth: 1,
//         borderColor: PALETTE.border,
//     },

//     panelContent: {
//         padding: 14,
//         gap: 12,
//         paddingBottom: 35,
//     },

//     label: {
//         fontSize: 12,
//         fontWeight: "700",
//         color: PALETTE.dark,
//     },

//     rowScroll: {
//         flexGrow: 0,
//     },

//     chip: {
//         flexDirection: "row",
//         alignItems: "center",
//         gap: 6,
//         paddingHorizontal: 12,
//         paddingVertical: 8,
//         borderRadius: 999,
//         backgroundColor: PALETTE.canvas,
//         borderWidth: 1,
//         borderColor: PALETTE.border,
//         marginRight: 8,
//     },

//     chipActive: {
//         backgroundColor: PALETTE.dark,
//         borderColor: PALETTE.dark,
//     },

//     memberChipActive: {
//         backgroundColor: PALETTE.teal,
//         borderColor: PALETTE.teal,
//     },

//     chipText: {
//         fontSize: 12.5,
//         fontWeight: "600",
//         color: PALETTE.dark,
//     },

//     chipTextActive: {
//         color: PALETTE.white,
//     },

//     routeCard: {
//         backgroundColor: PALETTE.white,
//         borderRadius: 14,
//         borderWidth: 1,
//         borderColor: PALETTE.border,
//         padding: 10,
//         gap: 6,
//     },

//     inputRow: {
//         flexDirection: "row",
//         alignItems: "center",
//         gap: 8,
//     },

//     dot: {
//         width: 10,
//         height: 10,
//         borderRadius: 5,
//     },

//     input: {
//         flex: 1,
//         fontSize: 13.5,
//         color: PALETTE.dark,
//         paddingVertical: 8,
//         outlineStyle: "none",
//     },

//     pinBtn: {
//         width: 34,
//         height: 34,
//         borderRadius: 17,
//         backgroundColor: PALETTE.canvas,
//         alignItems: "center",
//         justifyContent: "center",
//     },

//     pinBtnStartActive: {
//         backgroundColor: "#16A34A",
//     },

//     pinBtnEndActive: {
//         backgroundColor: PALETTE.accent,
//     },

//     dividerRow: {
//         flexDirection: "row",
//         alignItems: "center",
//         gap: 8,
//     },

//     hairline: {
//         flex: 1,
//         height: 1,
//         backgroundColor: PALETTE.border,
//     },

//     swapBtn: {
//         width: 28,
//         height: 28,
//         borderRadius: 14,
//         backgroundColor: PALETTE.canvas,
//         alignItems: "center",
//         justifyContent: "center",
//     },

//     dropdown: {
//         backgroundColor: PALETTE.white,
//         borderRadius: 12,
//         borderWidth: 1,
//         borderColor: PALETTE.border,
//         overflow: "hidden",
//     },

//     dropdownItem: {
//         flexDirection: "row",
//         alignItems: "center",
//         gap: 10,
//         padding: 11,
//         borderBottomWidth: 1,
//         borderBottomColor: PALETTE.border,
//     },

//     dropdownTitle: {
//         fontSize: 13,
//         fontWeight: "700",
//         color: PALETTE.dark,
//     },

//     dropdownText: {
//         fontSize: 11.5,
//         color: PALETTE.muted,
//         marginTop: 3,
//     },

//     noResults: {
//         fontSize: 12,
//         color: PALETTE.muted,
//         padding: 8,
//     },

//     modeSwitch: {
//         flexDirection: "row",
//         gap: 8,
//     },

//     modeBtn: {
//         flex: 1,
//         paddingVertical: 10,
//         borderRadius: 10,
//         backgroundColor: PALETTE.canvas,
//         alignItems: "center",
//         borderWidth: 1,
//         borderColor: PALETTE.border,
//     },

//     modeText: {
//         fontSize: 11.5,
//         fontWeight: "700",
//         color: PALETTE.dark,
//     },

//     titleInput: {
//         backgroundColor: PALETTE.white,
//         borderRadius: 11,
//         borderWidth: 1,
//         borderColor: PALETTE.border,
//         paddingHorizontal: 12,
//         paddingVertical: 11,
//         fontSize: 13,
//         color: PALETTE.dark,
//         outlineStyle: "none",
//     },

//     summaryBox: {
//         backgroundColor: PALETTE.tealTint,
//         borderRadius: 10,
//         padding: 12,
//         alignItems: "center",
//     },

//     summaryContent: {
//         flexDirection: "row",
//         alignItems: "center",
//         gap: 8,
//     },

//     summaryText: {
//         fontSize: 13,
//         fontWeight: "700",
//         color: PALETTE.dark,
//     },

//     statusBanner: {
//         borderRadius: 10,
//         padding: 10,
//         borderWidth: 1,
//     },

//     statusSuccess: {
//         backgroundColor: PALETTE.tealTint,
//         borderColor: PALETTE.teal,
//     },

//     statusError: {
//         backgroundColor: PALETTE.accentTint,
//         borderColor: PALETTE.accent,
//     },

//     statusText: {
//         fontSize: 12.5,
//         fontWeight: "600",
//         color: PALETTE.dark,
//     },

//     saveBtn: {
//         flexDirection: "row",
//         alignItems: "center",
//         justifyContent: "center",
//         gap: 8,
//         backgroundColor: PALETTE.accent,
//         borderRadius: 12,
//         paddingVertical: 14,
//     },

//     saveBtnText: {
//         color: PALETTE.white,
//         fontSize: 14,
//         fontWeight: "700",
//     },

//     floatingBadge: {
//         position: "absolute",
//         top: 14,
//         alignSelf: "center",
//         zIndex: 10,
//         maxWidth: "85%",
//         backgroundColor: PALETTE.dark,
//         paddingHorizontal: 14,
//         paddingVertical: 9,
//         borderRadius: 999,
//     },

//     floatingText: {
//         color: PALETTE.white,
//         fontSize: 12,
//         fontWeight: "700",
//     },
// });
import { useEffect, useState } from "react";
import { Platform, StyleSheet, Text, View } from "react-native";

const Maps = Platform.OS !== "web" ? require("react-native-maps") : null;
const MapView = Maps?.default;
const Marker = Maps?.Marker;
const Polyline = Maps?.Polyline;

const Mobile = () => {
    const [state] = useState({
        pickupCords: {
            latitude: 21.6417,
            longitude: 69.6293,
            latitudeDelta: 0.15,
            longitudeDelta: 0.15,
        },
        droplocationCords: {
            latitude: 21.6855,
            longitude: 69.7443,
            latitudeDelta: 0.15,
            longitudeDelta: 0.15,
        },
    });

    const { pickupCords, droplocationCords } = state;
    const [routeCoords, setRouteCoords] = useState([]);
    const [routeInfo, setRouteInfo] = useState(null);

    // Fetch free road route using OSRM (no API key needed)
    useEffect(() => {
        const fetchFreeRoute = async () => {
            try {
                const url = `https://router.project-osrm.org/route/v1/driving/${pickupCords.longitude},${pickupCords.latitude};${droplocationCords.longitude},${droplocationCords.latitude}?overview=full&geometries=geojson`;
                const res = await fetch(url);
                const data = await res.json();

                if (data.routes && data.routes.length > 0) {
                    const route = data.routes[0];
                    // OSRM returns [lng, lat] -> convert to { latitude, longitude }
                    const coords = route.geometry.coordinates.map(
                        ([lng, lat]) => ({
                            latitude: lat,
                            longitude: lng,
                        })
                    );
                    setRouteCoords(coords);
                    setRouteInfo({
                        km: (route.distance / 1000).toFixed(1),
                        min: Math.round(route.duration / 60),
                    });
                }
            } catch (error) {
                console.log("Free route fetch error:", error);
            }
        };

        fetchFreeRoute();
    }, [pickupCords, droplocationCords]);

    // 1. Windows PC / Laptop Browser (Web)
    if (Platform.OS === "web") {
        const leafletPoly = routeCoords.map((c) => [c.latitude, c.longitude]);

        const mapHtml = `
            <!DOCTYPE html>
            <html>
                <head>
                    <meta name="viewport" content="width=device-width, initial-scale=1.0" />
                    <link rel="stylesheet" href="https://unpkg.com/leaflet@1.9.4/dist/leaflet.css" />
                    <script src="https://unpkg.com/leaflet@1.9.4/dist/leaflet.js"></script>
                    <style>
                        html, body, #map { height: 100%; width: 100%; margin: 0; padding: 0; }
                    </style>
                </head>
                <body>
                    <div id="map"></div>
                    <script>
                        const map = L.map('map').setView([${pickupCords.latitude}, ${pickupCords.longitude}], 12);
                        L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
                            attribution: '© OpenStreetMap'
                        }).addTo(map);

                        L.marker([${pickupCords.latitude}, ${pickupCords.longitude}])
                            .addTo(map).bindPopup('Pickup: Porbandar');

                        L.marker([${droplocationCords.latitude}, ${droplocationCords.longitude}])
                            .addTo(map).bindPopup('Drop: Ranavav');

                        const polyCoords = ${JSON.stringify(leafletPoly)};
                        if (polyCoords.length > 0) {
                            const line = L.polyline(polyCoords, { color: '#1A73E8', weight: 5 }).addTo(map);
                            map.fitBounds(line.getBounds(), { padding: [40, 40] });
                        }
                    </script>
                </body>
            </html>
        `;

        return (
            <View style={styles.webContainer}>
                {routeInfo && (
                    <View style={styles.infoBadge}>
                        <Text style={styles.infoText}>
                            Porbandar → Ranavav · {routeInfo.km} km (~{routeInfo.min} min)
                        </Text>
                    </View>
                )}
                <iframe
                    title="GeoMap"
                    srcDoc={mapHtml}
                    style={{ width: "100%", height: "100%", border: "none" }}
                />
            </View>
        );
    }

    // 2. Android & iOS (Mobile) — Uses free <Polyline> instead of MapViewDirections
    return (
        <View style={styles.container}>
            {routeInfo && (
                <View style={styles.infoBadge}>
                    <Text style={styles.infoText}>
                        Porbandar → Ranavav · {routeInfo.km} km (~{routeInfo.min} min)
                    </Text>
                </View>
            )}
            <MapView style={styles.map} initialRegion={pickupCords}>
                <Marker
                    coordinate={pickupCords}
                    title="Pickup"
                    description="Porbandar"
                    pinColor="green"
                />
                <Marker
                    coordinate={droplocationCords}
                    title="Drop"
                    description="Ranavav"
                    pinColor="red"
                />
                {routeCoords.length > 0 && (
                    <Polyline
                        coordinates={routeCoords}
                        strokeColor="#1A73E8"
                        strokeWidth={5}
                    />
                )}
            </MapView>
        </View>
    );
};

const styles = StyleSheet.create({
    container: {
        flex: 1,
        backgroundColor: "#EFE8DD",
    },
    webContainer: {
        flex: 1,
        width: "100%",
        minHeight: 500,
        height: "85vh",
        backgroundColor: "#EFE8DD",
        position: "relative",
    },
    map: {
        flex: 1,
        width: "100%",
        height: "100%",
    },
    infoBadge: {
        position: "absolute",
        top: 14,
        alignSelf: "center",
        zIndex: 10,
        backgroundColor: "#303841",
        paddingHorizontal: 14,
        paddingVertical: 8,
        borderRadius: 20,
        elevation: 4,
    },
    infoText: {
        color: "#FFFFFF",
        fontSize: 13,
        fontWeight: "700",
    },
});

export default Mobile;