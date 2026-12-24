import { Ionicons } from "@expo/vector-icons";
import * as Location from "expo-location";
import { onAuthStateChanged } from "firebase/auth";
import {
    arrayUnion,
    doc,
    getFirestore,
    onSnapshot,
    setDoc,
} from "firebase/firestore";
import { useEffect, useMemo, useRef, useState } from "react";
import {
    Alert,
    Platform,
    ScrollView,
    StyleSheet,
    Text,
    TouchableOpacity,
    useWindowDimensions,
    View,
} from "react-native";

// Adjust this path if firebase.js sits in a different folder
import { auth } from "../../../context/firebase";

let db = null;
try {
    db = auth?.app ? getFirestore(auth.app) : null;
} catch (err) {
    console.log("Firestore init error:", err);
}

const Maps = Platform.OS !== "web" ? require("react-native-maps") : null;
const MapView = Maps?.default || Maps;
const Marker = Maps?.Marker;
const Polyline = Maps?.Polyline;

const COLLECTION_NAME = "tracking_history";
const DEFAULT_CENTER = { lat: 21.6417, lng: 69.6293 };
const DESKTOP_PANEL_WIDTH = 368;

const COLORS = {
    cream: "#EFE8DD",
    surface: "#FAF8F4",
    white: "#FFFFFF",
    dark: "#303841",
    teal: "#76ABAE",
    accent: "#FF5722",
    historyRed: "#DC2626",
    livePurple: "#7C3AED",
    border: "#E6DEC9",
    muted: "#6B7280",
    redSoft: "rgba(220, 38, 38, 0.1)",
    purpleSoft: "rgba(124, 58, 237, 0.11)",
    tealSoft: "rgba(118, 171, 174, 0.14)",
    accentSoft: "rgba(255, 87, 34, 0.1)",
};

const getDistanceMeters = (lat1, lng1, lat2, lng2) => {
    const R = 6371000;
    const toRad = (deg) => (deg * Math.PI) / 180;
    const dLat = toRad(lat2 - lat1);
    const dLng = toRad(lng2 - lng1);
    const a =
        Math.sin(dLat / 2) * Math.sin(dLat / 2) +
        Math.cos(toRad(lat1)) *
        Math.cos(toRad(lat2)) *
        Math.sin(dLng / 2) *
        Math.sin(dLng / 2);
    return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
};

const roundCoord = (val) => Number(val.toFixed(6));

const computeTrailKm = (points) => {
    if (!Array.isArray(points) || points.length < 2) return "0.00";
    let meters = 0;
    for (let i = 1; i < points.length; i++) {
        meters += getDistanceMeters(
            points[i - 1].lat,
            points[i - 1].lng,
            points[i].lat,
            points[i].lng
        );
    }
    return (meters / 1000).toFixed(2);
};

export default function LiveRouteTracker({
    minMoveMeters = 5,
    trackingEnabled = true,
    height: customHeight,
}) {
    const mapRef = useRef(null);
    const iframeRef = useRef(null);
    const { width: winWidth, height: winHeight } = useWindowDimensions();
    const isDesktop = winWidth >= 900;

    const [measuredHeight, setMeasuredHeight] = useState(0);
    const [user, setUser] = useState(null);
    const [authReady, setAuthReady] = useState(false);

    // Saved coordinates array: [{ lat, lng }, ...]
    const [trail, setTrail] = useState([]);
    const [liveLocation, setLiveLocation] = useState(null);
    const [followLive, setFollowLive] = useState(false);
    const [isPaused, setIsPaused] = useState(false);
    const [mapReady, setMapReady] = useState(false);
    const [mapBootCount, setMapBootCount] = useState(0);
    const [fitTrigger, setFitTrigger] = useState(0);

    const [gpsStatus, setGpsStatus] = useState("Waiting for GPS...");
    const [syncStatus, setSyncStatus] = useState("Checking user...");

    const activeTracking = trackingEnabled && !isPaused;

    // Refs to prevent stale closures inside GPS callbacks
    const userRef = useRef(null);
    const trailRef = useRef([]);
    const lastSavedRef = useRef(null);
    const latestGpsRef = useRef(null);
    const historyLoadedRef = useRef(false);
    const hasNativeFitRef = useRef(false);
    const activeTrackingRef = useRef(activeTracking);

    userRef.current = user;
    trailRef.current = trail;
    activeTrackingRef.current = activeTracking;

    // Fill viewport cleanly on desktop web (minus ~76px header) without a cramped box
    const fallbackHeight = isDesktop
        ? Math.max(600, Math.round(winHeight > 0 ? winHeight - 76 : 700))
        : Math.max(500, Math.round(winHeight > 0 ? winHeight - 60 : 640));

    const effectiveHeight =
        customHeight || (measuredHeight >= 300 ? measuredHeight : fallbackHeight);

    const saveCoordinateIfMoved = async (lat, lng) => {
        const cleanCoord = { lat: roundCoord(lat), lng: roundCoord(lng) };
        latestGpsRef.current = cleanCoord;
        setLiveLocation(cleanCoord);

        const activeUser = userRef.current;
        if (
            !activeTrackingRef.current ||
            !activeUser ||
            !db ||
            !historyLoadedRef.current
        ) {
            return;
        }

        const lastSaved = lastSavedRef.current;
        if (lastSaved) {
            const moved = getDistanceMeters(
                lastSaved.lat,
                lastSaved.lng,
                cleanCoord.lat,
                cleanCoord.lng
            );
            if (moved < minMoveMeters) return;
        }

        const previousLast = lastSavedRef.current;
        lastSavedRef.current = cleanCoord;

        setTrail((prev) => {
            const tail = prev[prev.length - 1];
            if (
                tail &&
                tail.lat === cleanCoord.lat &&
                tail.lng === cleanCoord.lng
            ) {
                return prev;
            }
            return [...prev, cleanCoord];
        });

        try {
            const userDocRef = doc(db, COLLECTION_NAME, activeUser.uid);
            await setDoc(
                userDocRef,
                {
                    uid: activeUser.uid,
                    email: activeUser.email || "",
                    displayName: activeUser.displayName || "",
                    coordinates: arrayUnion(cleanCoord),
                },
                { merge: true }
            );
            setSyncStatus("Synced live");
        } catch (err) {
            lastSavedRef.current = previousLast;
            console.log("Firestore route save error:", err);
            setSyncStatus(err?.message || "Sync failed");
        }
    };

    // 1. Auth session listener (restores user after refresh)
    useEffect(() => {
        if (!auth) {
            setAuthReady(true);
            setSyncStatus("Auth missing");
            return;
        }

        const unsub = onAuthStateChanged(auth, (currentUser) => {
            setUser(currentUser || null);
            setAuthReady(true);
            if (!currentUser) {
                historyLoadedRef.current = false;
                lastSavedRef.current = null;
                setTrail([]);
                setSyncStatus("Sign in to save");
            }
        });

        return () => unsub();
    }, []);

    // 2. Listen to the single Firestore document so the red line persists after refresh
    useEffect(() => {
        if (!authReady) return;
        if (!user || !db) {
            historyLoadedRef.current = false;
            return;
        }

        const userDocRef = doc(db, COLLECTION_NAME, user.uid);
        setSyncStatus("Loading trail...");

        const unsub = onSnapshot(
            userDocRef,
            (snapshot) => {
                if (snapshot.exists()) {
                    const data = snapshot.data();
                    const savedCoords = Array.isArray(data?.coordinates)
                        ? data.coordinates.filter(
                            (pt) =>
                                typeof pt?.lat === "number" &&
                                typeof pt?.lng === "number" &&
                                !isNaN(pt.lat) &&
                                !isNaN(pt.lng)
                        )
                        : [];

                    setTrail(savedCoords);
                    trailRef.current = savedCoords;
                    lastSavedRef.current =
                        savedCoords.length > 0
                            ? savedCoords[savedCoords.length - 1]
                            : null;
                    setSyncStatus("Synced live");
                } else {
                    setTrail([]);
                    trailRef.current = [];
                    lastSavedRef.current = null;
                    setSyncStatus("Ready to track");
                }

                historyLoadedRef.current = true;

                if (latestGpsRef.current) {
                    saveCoordinateIfMoved(
                        latestGpsRef.current.lat,
                        latestGpsRef.current.lng
                    );
                }
            },
            (err) => {
                console.log("Firestore read error:", err);
                setSyncStatus(err?.message || "Read error");
            }
        );

        return () => unsub();
    }, [authReady, user?.uid]);

    // 3. GPS watcher (Expo Web + Expo Android/iOS)
    useEffect(() => {
        if (!activeTracking) {
            setGpsStatus("Tracking paused");
            return;
        }

        let subscription = null;
        let webWatchId = null;
        let active = true;
        const maxAccuracy = Platform.OS === "web" ? 5000 : 100;

        const handleFix = (coords) => {
            if (!active || !coords) return;
            const { latitude, longitude, accuracy } = coords;
            if (
                typeof latitude !== "number" ||
                typeof longitude !== "number" ||
                isNaN(latitude) ||
                isNaN(longitude) ||
                (latitude === 0 && longitude === 0)
            ) {
                return;
            }

            if (
                typeof accuracy === "number" &&
                accuracy > maxAccuracy &&
                latestGpsRef.current
            ) {
                return;
            }

            setGpsStatus("GPS locked");
            saveCoordinateIfMoved(latitude, longitude);
        };

        const startWatcher = async () => {
            if (Platform.OS === "web") {
                if (
                    typeof window === "undefined" ||
                    typeof navigator === "undefined" ||
                    !navigator.geolocation
                ) {
                    if (active) setGpsStatus("GPS unavailable");
                    return;
                }

                const startWebWatch = (highAccuracy) => {
                    if (!active) return;
                    if (webWatchId !== null) {
                        navigator.geolocation.clearWatch(webWatchId);
                    }
                    webWatchId = navigator.geolocation.watchPosition(
                        (pos) => handleFix(pos.coords),
                        (err) => {
                            if (!active) return;
                            if (highAccuracy && err.code !== 1) {
                                startWebWatch(false);
                                return;
                            }
                            setGpsStatus(err.message || "GPS error");
                        },
                        {
                            enableHighAccuracy: highAccuracy,
                            maximumAge: 3000,
                            timeout: 15000,
                        }
                    );
                };

                startWebWatch(true);
                return;
            }

            try {
                const { status } =
                    await Location.requestForegroundPermissionsAsync();
                if (status !== "granted") {
                    if (active) setGpsStatus("Permission denied");
                    return;
                }

                try {
                    const initial = await Location.getCurrentPositionAsync({
                        accuracy: Location.Accuracy.High,
                    });
                    handleFix(initial?.coords);
                } catch {
                    // Let watchPositionAsync keep attempting
                }

                subscription = await Location.watchPositionAsync(
                    {
                        accuracy: Location.Accuracy.High,
                        timeInterval: 2000,
                        distanceInterval: Math.max(1, minMoveMeters),
                    },
                    (pos) => handleFix(pos?.coords),
                    (err) => {
                        if (active) setGpsStatus(String(err || "GPS error"));
                    }
                );

                if (!active) subscription?.remove?.();
            } catch (err) {
                if (active) setGpsStatus(err?.message || "GPS start error");
            }
        };

        startWatcher();

        return () => {
            active = false;
            subscription?.remove?.();
            if (
                webWatchId !== null &&
                typeof navigator !== "undefined" &&
                navigator.geolocation
            ) {
                navigator.geolocation.clearWatch(webWatchId);
            }
        };
    }, [activeTracking, minMoveMeters]);

    // 4. Web iframe ready handshake
    useEffect(() => {
        if (Platform.OS !== "web" || typeof window === "undefined") return;

        const onMessage = (event) => {
            if (event?.data?.type === "LIVE_MAP_READY") {
                setMapBootCount((n) => n + 1);
            }
        };

        window.addEventListener("message", onMessage);
        return () => window.removeEventListener("message", onMessage);
    }, []);

    // 5. Push live trail, marker & desktop padding into Leaflet WITHOUT reload
    useEffect(() => {
        if (
            Platform.OS !== "web" ||
            mapBootCount === 0 ||
            !iframeRef.current?.contentWindow
        ) {
            return;
        }

        iframeRef.current.contentWindow.postMessage(
            {
                type: "LIVE_MAP_UPDATE",
                trail,
                liveLocation,
                followLive,
                fitTrigger,
                isDesktop,
                padTopLeft: isDesktop ? [DESKTOP_PANEL_WIDTH + 52, 92] : [44, 132],
                padBottomRight: isDesktop ? [88, 60] : [44, 128],
            },
            "*"
        );
    }, [mapBootCount, trail, liveLocation, followLive, fitTrigger, isDesktop]);

    const nativeTrailCoords = useMemo(
        () => trail.map((pt) => ({ latitude: pt.lat, longitude: pt.lng })),
        [trail]
    );

    const trailKm = useMemo(() => computeTrailKm(trail), [trail]);

    // 6. Native initial fit
    useEffect(() => {
        if (Platform.OS === "web" || !mapReady || !mapRef.current) return;
        if (hasNativeFitRef.current) return;

        if (nativeTrailCoords.length >= 2) {
            hasNativeFitRef.current = true;
            setTimeout(() => {
                mapRef.current?.fitToCoordinates(nativeTrailCoords, {
                    edgePadding: { top: 120, right: 50, bottom: 130, left: 50 },
                    animated: true,
                });
            }, 200);
        } else if (liveLocation) {
            hasNativeFitRef.current = true;
            mapRef.current.animateToRegion(
                {
                    latitude: liveLocation.lat,
                    longitude: liveLocation.lng,
                    latitudeDelta: 0.008,
                    longitudeDelta: 0.008,
                },
                450
            );
        }
    }, [mapReady, nativeTrailCoords, liveLocation]);

    // 7. Native follow live camera
    useEffect(() => {
        if (
            Platform.OS === "web" ||
            !mapReady ||
            !followLive ||
            !liveLocation ||
            !mapRef.current
        ) {
            return;
        }

        mapRef.current.animateToRegion(
            {
                latitude: liveLocation.lat,
                longitude: liveLocation.lng,
                latitudeDelta: 0.006,
                longitudeDelta: 0.006,
            },
            400
        );
    }, [followLive, liveLocation, mapReady]);

    const handleFitTrail = () => {
        setFollowLive(false);
        setFitTrigger((n) => n + 1);

        if (Platform.OS !== "web" && mapRef.current) {
            if (nativeTrailCoords.length >= 2) {
                mapRef.current.fitToCoordinates(nativeTrailCoords, {
                    edgePadding: { top: 120, right: 50, bottom: 130, left: 50 },
                    animated: true,
                });
            } else if (liveLocation) {
                mapRef.current.animateToRegion(
                    {
                        latitude: liveLocation.lat,
                        longitude: liveLocation.lng,
                        latitudeDelta: 0.008,
                        longitudeDelta: 0.008,
                    },
                    400
                );
            }
        }
    };

    const runClearTrail = async () => {
        setTrail([]);
        trailRef.current = [];
        lastSavedRef.current = latestGpsRef.current || null;

        if (user && db) {
            try {
                await setDoc(
                    doc(db, COLLECTION_NAME, user.uid),
                    {
                        uid: user.uid,
                        email: user.email || "",
                        displayName: user.displayName || "",
                        coordinates: [],
                    },
                    { merge: true }
                );
                setSyncStatus("Trail cleared");
            } catch (err) {
                setSyncStatus(err?.message || "Clear failed");
            }
        }
    };

    const handleClearTrail = () => {
        if (Platform.OS === "web") {
            if (window.confirm("Clear all saved red trail coordinates?")) {
                runClearTrail();
            }
            return;
        }

        Alert.alert(
            "Clear Trail",
            "Remove all saved red line coordinates from Firebase?",
            [
                { text: "Cancel", style: "cancel" },
                { text: "Clear", style: "destructive", onPress: runClearTrail },
            ]
        );
    };

    // Stable Leaflet HTML (never reloads during live movement)
    const mapHtml = useMemo(() => {
        return `
<!DOCTYPE html>
<html>
<head>
    <meta charset="utf-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0" />
    <meta name="referrer" content="origin" />
    <link rel="stylesheet" href="https://unpkg.com/leaflet@1.9.4/dist/leaflet.css" />
    <script src="https://unpkg.com/leaflet@1.9.4/dist/leaflet.js"></script>
    <style>
        html, body, #map {
            height: 100%;
            width: 100%;
            margin: 0;
            padding: 0;
            background: #EFE8DD;
        }
        .leaflet-control-zoom {
            border: none !important;
            border-radius: 16px !important;
            overflow: hidden;
            box-shadow: 0 8px 24px rgba(48, 56, 65, 0.16) !important;
        }
        .leaflet-control-zoom a {
            width: 38px !important;
            height: 38px !important;
            line-height: 38px !important;
            font-size: 18px !important;
            color: #303841 !important;
            background: rgba(255, 255, 255, 0.96) !important;
            border-bottom: 1px solid #EFE8DD !important;
        }
        .leaflet-control-zoom a:hover {
            background: #FAF8F4 !important;
        }
        .leaflet-tooltip.live-label {
            background: #303841;
            color: #FFFFFF;
            border: 1px solid rgba(255, 255, 255, 0.22);
            border-radius: 999px;
            padding: 3px 10px;
            font-size: 10px;
            font-weight: 800;
            letter-spacing: 0.7px;
            font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif;
            box-shadow: 0 6px 16px rgba(48, 56, 65, 0.28);
            white-space: nowrap;
        }
        .leaflet-tooltip.live-label::before {
            border-top-color: #303841;
        }
        .leaflet-control-attribution {
            background: rgba(255, 255, 255, 0.72) !important;
            border-radius: 10px 0 0 0;
            padding: 2px 8px !important;
            font-size: 10px !important;
        }
    </style>
</head>
<body>
    <div id="map"></div>
    <script>
        var map = L.map('map', { zoomControl: true }).setView(
            [${DEFAULT_CENTER.lat}, ${DEFAULT_CENTER.lng}],
            13
        );

        var osm = L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
            attribution: '© OpenStreetMap',
            maxZoom: 19
        }).addTo(map);

        var fallbackLoaded = false;
        osm.on('tileerror', function() {
            if (!fallbackLoaded) {
                fallbackLoaded = true;
                L.tileLayer('https://{s}.basemaps.cartocdn.com/rastertiles/voyager/{z}/{x}/{y}{r}.png', {
                    attribution: '© OpenStreetMap © CARTO',
                    maxZoom: 19
                }).addTo(map);
            }
        });

        var liveIcon = L.divIcon({
            className: 'live-pin',
            html: '<svg width="32" height="42" viewBox="0 0 32 42" fill="none" xmlns="http://www.w3.org/2000/svg" style="filter:drop-shadow(0 4px 8px rgba(48,56,65,0.34));"><path d="M16 1C7.716 1 1 7.716 1 16C1 27.25 16 41 16 41C16 41 31 27.25 31 16C31 7.716 24.284 1 16 1Z" fill="#7C3AED" stroke="#FFFFFF" stroke-width="2.2"/></svg>',
            iconSize: [32, 42],
            iconAnchor: [16, 41],
            popupAnchor: [0, -37]
        });

        var redCasing = null;
        var redLine = null;
        var startDot = null;
        var liveMarker = null;
        var hasInitialFit = false;
        var lastFitTrigger = 0;

        function positionControls(isDesktop) {
            var ctrl = document.querySelector('.leaflet-top.leaflet-left');
            if (!ctrl) return;
            if (isDesktop) {
                ctrl.style.display = 'block';
                ctrl.style.left = '${DESKTOP_PANEL_WIDTH + 44}px';
                ctrl.style.top = '20px';
            } else {
                ctrl.style.display = 'none';
            }
        }

        function panWithOffset(latlng, isDesktop) {
            if (isDesktop) {
                var offset = Math.round(${DESKTOP_PANEL_WIDTH} / 2 + 12);
                var pt = map.project(latlng, map.getZoom()).subtract([offset, 0]);
                map.panTo(map.unproject(pt, map.getZoom()), { animate: true, duration: 0.4 });
            } else {
                map.panTo(latlng, { animate: true, duration: 0.4 });
            }
        }

        window.addEventListener('message', function(event) {
            var msg = event.data;
            if (!msg || msg.type !== 'LIVE_MAP_UPDATE') return;

            positionControls(!!msg.isDesktop);

            var pts = (msg.trail || []).map(function(p) { return [p.lat, p.lng]; });

            if (pts.length >= 2) {
                if (!redCasing) {
                    redCasing = L.polyline(pts, {
                        color: '#FFFFFF',
                        weight: 10,
                        opacity: 0.92,
                        lineJoin: 'round',
                        lineCap: 'round'
                    }).addTo(map);
                } else {
                    redCasing.setLatLngs(pts);
                }

                if (!redLine) {
                    redLine = L.polyline(pts, {
                        color: '#DC2626',
                        weight: 5.5,
                        opacity: 1,
                        lineJoin: 'round',
                        lineCap: 'round'
                    }).addTo(map);
                } else {
                    redLine.setLatLngs(pts);
                    redLine.bringToFront();
                }
            } else {
                if (redCasing) redCasing.setLatLngs([]);
                if (redLine) redLine.setLatLngs([]);
            }

            if (pts.length >= 1) {
                if (!startDot) {
                    startDot = L.circleMarker(pts[0], {
                        radius: 6.5,
                        color: '#FFFFFF',
                        weight: 2.5,
                        fillColor: '#DC2626',
                        fillOpacity: 1
                    }).addTo(map).bindPopup('Trail Start');
                } else {
                    startDot.setLatLng(pts[0]);
                }
            } else if (startDot) {
                map.removeLayer(startDot);
                startDot = null;
            }

            var markerPos = msg.liveLocation
                ? [msg.liveLocation.lat, msg.liveLocation.lng]
                : (pts.length >= 1 ? pts[pts.length - 1] : null);

            if (markerPos) {
                if (!liveMarker) {
                    liveMarker = L.marker(markerPos, {
                        icon: liveIcon,
                        zIndexOffset: 1000
                    }).addTo(map).bindTooltip('LIVE', {
                        permanent: true,
                        direction: 'top',
                        offset: [0, -40],
                        className: 'live-label',
                        opacity: 1
                    });
                } else {
                    liveMarker.setLatLng(markerPos);
                }
            }

            var triggerFit = msg.fitTrigger && msg.fitTrigger !== lastFitTrigger;
            if (triggerFit) lastFitTrigger = msg.fitTrigger;

            var padOpts = {
                paddingTopLeft: msg.padTopLeft || [44, 120],
                paddingBottomRight: msg.padBottomRight || [44, 120],
                maxZoom: 17
            };

            if ((!hasInitialFit && pts.length >= 2) || (triggerFit && pts.length >= 2)) {
                hasInitialFit = true;
                map.fitBounds(redLine.getBounds(), padOpts);
            } else if ((!hasInitialFit && markerPos) || (triggerFit && markerPos)) {
                hasInitialFit = true;
                map.fitBounds(L.latLngBounds([markerPos]), padOpts);
            } else if (msg.followLive && msg.liveLocation) {
                panWithOffset([msg.liveLocation.lat, msg.liveLocation.lng], !!msg.isDesktop);
            }
        });

        setTimeout(function() {
            map.invalidateSize();
            window.parent.postMessage({ type: 'LIVE_MAP_READY' }, '*');
        }, 180);
        window.addEventListener('resize', function() { map.invalidateSize(); });
    </script>
</body>
</html>
        `;
    }, []);

    const activePinCoord =
        liveLocation || (trail.length > 0 ? trail[trail.length - 1] : null);

    const userDisplayName =
        user?.displayName || (user?.email ? user.email.split("@")[0] : "Guest Rider");
    const userInitial = (userDisplayName[0] || "G").toUpperCase();
    const gpsOk = gpsStatus === "GPS locked";
    const syncOk = syncStatus === "Synced live" || syncStatus === "Ready to track";

    const renderMapCanvas = () =>
        Platform.OS === "web" ? (
            <iframe
                ref={iframeRef}
                title="LiveRouteMap"
                srcDoc={mapHtml}
                referrerPolicy="origin"
                style={{
                    width: "100%",
                    height: "100%",
                    border: "none",
                    display: "block",
                }}
            />
        ) : (
            <MapView
                ref={mapRef}
                style={styles.map}
                showsUserLocation={false}
                showsMyLocationButton={false}
                initialRegion={{
                    latitude: activePinCoord?.lat ?? DEFAULT_CENTER.lat,
                    longitude: activePinCoord?.lng ?? DEFAULT_CENTER.lng,
                    latitudeDelta: 0.015,
                    longitudeDelta: 0.015,
                }}
                onMapReady={() => setMapReady(true)}
            >
                {nativeTrailCoords.length >= 2 && (
                    <>
                        <Polyline
                            coordinates={nativeTrailCoords}
                            strokeColor="#FFFFFF"
                            strokeWidth={10}
                            zIndex={8}
                        />
                        <Polyline
                            coordinates={nativeTrailCoords}
                            strokeColor={COLORS.historyRed}
                            strokeWidth={5.5}
                            zIndex={9}
                        />
                    </>
                )}

                {nativeTrailCoords.length >= 1 && (
                    <Marker
                        coordinate={nativeTrailCoords[0]}
                        title="Trail Start"
                        anchor={{ x: 0.5, y: 0.5 }}
                        zIndex={10}
                        tracksViewChanges={false}
                    >
                        <View style={styles.startDot} />
                    </Marker>
                )}

                {activePinCoord && (
                    <Marker
                        coordinate={{
                            latitude: activePinCoord.lat,
                            longitude: activePinCoord.lng,
                        }}
                        title="Live Location"
                        description={`${activePinCoord.lat}, ${activePinCoord.lng}`}
                        pinColor={COLORS.livePurple}
                        zIndex={999}
                    />
                )}
            </MapView>
        );

    const renderCircularFabs = () => (
        <View style={[styles.fabColumn, isDesktop && styles.fabColumnDesktop]}>
            <TouchableOpacity
                style={[styles.fab, followLive && styles.fabActivePurple]}
                activeOpacity={0.85}
                accessibilityLabel="Follow live location"
                onPress={() => setFollowLive((prev) => !prev)}
            >
                <Ionicons
                    name="locate"
                    size={21}
                    color={followLive ? COLORS.white : COLORS.livePurple}
                />
            </TouchableOpacity>

            <TouchableOpacity
                style={styles.fab}
                activeOpacity={0.85}
                accessibilityLabel="Fit red trail on map"
                onPress={handleFitTrail}
            >
                <Ionicons
                    name="scan-outline"
                    size={20}
                    color={trail.length >= 2 ? COLORS.historyRed : COLORS.dark}
                />
            </TouchableOpacity>
        </View>
    );

    return (
        <View
            style={[styles.container, { height: effectiveHeight }]}
            onLayout={(e) => {
                const h = e?.nativeEvent?.layout?.height;
                if (h && Math.abs(h - measuredHeight) > 2) {
                    setMeasuredHeight(h);
                }
            }}
        >
            {/* FULL-BLEED MAP CANVAS */}
            {renderMapCanvas()}

            {/* DESKTOP RAPIDO-STYLE FLOATING UI */}
            {isDesktop ? (
                <>
                    {/* Top-Center Dark Glass Pill over Open Map Area */}
                    <View style={styles.desktopTopPillWrap} pointerEvents="none">
                        <View style={styles.desktopTopPill}>
                            <View
                                style={[
                                    styles.pulseDot,
                                    {
                                        backgroundColor: activeTracking
                                            ? COLORS.historyRed
                                            : COLORS.muted,
                                    },
                                ]}
                            />
                            <Text style={styles.desktopTopPillText}>
                                {activeTracking ? "Live Trail" : "Paused"} ·{" "}
                                {trailKm} km · {trail.length} pts
                            </Text>
                        </View>
                    </View>

                    {/* Floating Rounded Side Panel (Rapido-style pill shell) */}
                    <View style={styles.desktopPanel}>
                        <ScrollView
                            showsVerticalScrollIndicator={false}
                            contentContainerStyle={styles.desktopPanelInner}
                        >
                            {/* Top Brand + Status Row */}
                            <View style={styles.panelHeaderRow}>
                                <View
                                    style={[
                                        styles.liveBadge,
                                        !activeTracking && styles.pausedBadge,
                                    ]}
                                >
                                    <View
                                        style={[
                                            styles.liveBadgeDot,
                                            !activeTracking && {
                                                backgroundColor: COLORS.muted,
                                            },
                                        ]}
                                    />
                                    <Text
                                        style={[
                                            styles.liveBadgeText,
                                            !activeTracking && {
                                                color: COLORS.muted,
                                            },
                                        ]}
                                    >
                                        {activeTracking
                                            ? "LIVE RECORDING"
                                            : "TRACKING PAUSED"}
                                    </Text>
                                </View>

                                <View
                                    style={[
                                        styles.syncChip,
                                        syncOk
                                            ? styles.syncChipOk
                                            : styles.syncChipWarn,
                                    ]}
                                >
                                    <Ionicons
                                        name={
                                            syncOk
                                                ? "cloud-done-outline"
                                                : "cloud-offline-outline"
                                        }
                                        size={12}
                                        color={
                                            syncOk
                                                ? COLORS.teal
                                                : COLORS.accent
                                        }
                                    />
                                    <Text
                                        style={[
                                            styles.syncChipText,
                                            {
                                                color: syncOk
                                                    ? COLORS.dark
                                                    : COLORS.accent,
                                            },
                                        ]}
                                        numberOfLines={1}
                                    >
                                        {syncStatus}
                                    </Text>
                                </View>
                            </View>

                            {/* User Identity Pill */}
                            <View style={styles.userPill}>
                                <View style={styles.avatarCircle}>
                                    <Text style={styles.avatarText}>
                                        {userInitial}
                                    </Text>
                                </View>
                                <View style={styles.userInfoWrap}>
                                    <Text
                                        style={styles.userName}
                                        numberOfLines={1}
                                    >
                                        {userDisplayName}
                                    </Text>
                                    <Text
                                        style={styles.userEmail}
                                        numberOfLines={1}
                                    >
                                        {user?.email || "Sign in to sync route"}
                                    </Text>
                                </View>
                                <View
                                    style={[
                                        styles.gpsSignalDot,
                                        {
                                            backgroundColor: gpsOk
                                                ? "#10B981"
                                                : COLORS.accent,
                                        },
                                    ]}
                                />
                            </View>

                            {/* Hero Distance Pill Card */}
                            <View style={styles.heroStatsCard}>
                                <View style={styles.heroMainStat}>
                                    <Text style={styles.heroLabel}>
                                        DISTANCE COVERED
                                    </Text>
                                    <View style={styles.heroValueRow}>
                                        <Text style={styles.heroValue}>
                                            {trailKm}
                                        </Text>
                                        <Text style={styles.heroUnit}>km</Text>
                                    </View>
                                </View>

                                <View style={styles.heroSubRow}>
                                    <View style={styles.miniStatPill}>
                                        <Ionicons
                                            name="analytics-outline"
                                            size={14}
                                            color={COLORS.historyRed}
                                        />
                                        <Text style={styles.miniStatValue}>
                                            {trail.length}
                                        </Text>
                                        <Text style={styles.miniStatLabel}>
                                            saved pts
                                        </Text>
                                    </View>

                                    <View style={styles.miniStatPill}>
                                        <Ionicons
                                            name="footsteps-outline"
                                            size={14}
                                            color={COLORS.teal}
                                        />
                                        <Text style={styles.miniStatValue}>
                                            {minMoveMeters}m
                                        </Text>
                                        <Text style={styles.miniStatLabel}>
                                            step save
                                        </Text>
                                    </View>
                                </View>
                            </View>

                            {/* Active Coordinate Pill */}
                            <View style={styles.coordBar}>
                                <View style={styles.coordIconCircle}>
                                    <Ionicons
                                        name="pin"
                                        size={14}
                                        color={COLORS.livePurple}
                                    />
                                </View>
                                <View style={{ flex: 1 }}>
                                    <Text style={styles.coordLabel}>
                                        {gpsStatus}
                                    </Text>
                                    <Text
                                        style={styles.coordValue}
                                        numberOfLines={1}
                                    >
                                        {activePinCoord
                                            ? `${activePinCoord.lat.toFixed(
                                                6
                                            )}, ${activePinCoord.lng.toFixed(6)}`
                                            : "Waiting for coordinates..."}
                                    </Text>
                                </View>
                            </View>

                            {/* Clean Map Legend Pill */}
                            <View style={styles.legendPill}>
                                <View style={styles.legendItem}>
                                    <View style={styles.legendLineRed} />
                                    <Text style={styles.legendText}>
                                        Saved Red Trail
                                    </Text>
                                </View>
                                <View style={styles.legendItem}>
                                    <View style={styles.legendPinPurple} />
                                    <Text style={styles.legendText}>
                                        Live Position
                                    </Text>
                                </View>
                            </View>

                            {/* Rapido-style Pill Action Buttons */}
                            <TouchableOpacity
                                style={[
                                    styles.primaryPillBtn,
                                    !activeTracking &&
                                    styles.primaryPillBtnResume,
                                ]}
                                activeOpacity={0.85}
                                onPress={() => setIsPaused((p) => !p)}
                            >
                                <Ionicons
                                    name={activeTracking ? "pause" : "play"}
                                    size={17}
                                    color={COLORS.white}
                                />
                                <Text style={styles.primaryPillBtnText}>
                                    {activeTracking
                                        ? "Pause Recording"
                                        : "Resume Recording"}
                                </Text>
                            </TouchableOpacity>

                            <View style={styles.secondaryBtnRow}>
                                <TouchableOpacity
                                    style={[
                                        styles.secondaryPillBtn,
                                        followLive &&
                                        styles.secondaryPillBtnActive,
                                    ]}
                                    activeOpacity={0.85}
                                    onPress={() => setFollowLive((p) => !p)}
                                >
                                    <Ionicons
                                        name="locate"
                                        size={15}
                                        color={
                                            followLive
                                                ? COLORS.white
                                                : COLORS.livePurple
                                        }
                                    />
                                    <Text
                                        style={[
                                            styles.secondaryPillBtnText,
                                            followLive && {
                                                color: COLORS.white,
                                            },
                                        ]}
                                    >
                                        Follow
                                    </Text>
                                </TouchableOpacity>

                                <TouchableOpacity
                                    style={styles.secondaryPillBtn}
                                    activeOpacity={0.85}
                                    onPress={handleFitTrail}
                                >
                                    <Ionicons
                                        name="scan-outline"
                                        size={15}
                                        color={COLORS.dark}
                                    />
                                    <Text style={styles.secondaryPillBtnText}>
                                        Fit Trail
                                    </Text>
                                </TouchableOpacity>
                            </View>

                            <TouchableOpacity
                                style={styles.clearGhostBtn}
                                activeOpacity={0.8}
                                onPress={handleClearTrail}
                            >
                                <Ionicons
                                    name="trash-outline"
                                    size={15}
                                    color={COLORS.accent}
                                />
                                <Text style={styles.clearGhostBtnText}>
                                    Clear Saved Trail
                                </Text>
                            </TouchableOpacity>
                        </ScrollView>
                    </View>

                    {renderCircularFabs()}
                </>
            ) : (
                /* MOBILE CLEAN FLOATING PILL UI */
                <>
                    <View style={styles.mobileTopPill}>
                        <View style={styles.avatarCircleSmall}>
                            <Text style={styles.avatarTextSmall}>
                                {userInitial}
                            </Text>
                        </View>
                        <View style={{ flex: 1 }}>
                            <Text
                                style={styles.mobileUserTitle}
                                numberOfLines={1}
                            >
                                {user?.email || "Not signed in"}
                            </Text>
                            <Text style={styles.mobileMetaSub} numberOfLines={1}>
                                {gpsStatus} · {syncStatus}
                            </Text>
                        </View>
                        <View
                            style={[
                                styles.pulseDot,
                                {
                                    backgroundColor: activeTracking
                                        ? COLORS.historyRed
                                        : COLORS.muted,
                                },
                            ]}
                        />
                    </View>

                    {renderCircularFabs()}

                    <View style={styles.mobileBottomBar}>
                        <View style={styles.mobileStatsWrap}>
                            <Text style={styles.mobileKmText}>
                                {trailKm} <Text style={styles.mobileKmUnit}>km</Text>
                            </Text>
                            <Text style={styles.mobilePtsText}>
                                {trail.length} pts · {minMoveMeters}m
                            </Text>
                        </View>

                        <View style={styles.mobileActionsWrap}>
                            <TouchableOpacity
                                style={[
                                    styles.mobileActionPill,
                                    {
                                        backgroundColor: activeTracking
                                            ? COLORS.dark
                                            : COLORS.accent,
                                    },
                                ]}
                                activeOpacity={0.85}
                                onPress={() => setIsPaused((p) => !p)}
                            >
                                <Ionicons
                                    name={activeTracking ? "pause" : "play"}
                                    size={15}
                                    color={COLORS.white}
                                />
                                <Text style={styles.mobileActionText}>
                                    {activeTracking ? "Pause" : "Start"}
                                </Text>
                            </TouchableOpacity>

                            <TouchableOpacity
                                style={styles.mobileIconBtn}
                                activeOpacity={0.85}
                                onPress={handleClearTrail}
                            >
                                <Ionicons
                                    name="trash-outline"
                                    size={17}
                                    color={COLORS.accent}
                                />
                            </TouchableOpacity>
                        </View>
                    </View>
                </>
            )}
        </View>
    );
}

const webGlassCard =
    Platform.OS === "web"
        ? {
            backdropFilter: "blur(14px)",
            boxShadow:
                "0 16px 40px rgba(48, 56, 65, 0.14), 0 2px 6px rgba(48, 56, 65, 0.06)",
        }
        : {};

const webButtonShadow =
    Platform.OS === "web"
        ? {
            cursor: "pointer",
            boxShadow: "0 8px 20px rgba(48, 56, 65, 0.14)",
        }
        : {};

const styles = StyleSheet.create({
    container: {
        width: "100%",
        position: "relative",
        backgroundColor: COLORS.cream,
        overflow: "hidden",
    },
    map: {
        width: "100%",
        height: "100%",
    },
    startDot: {
        width: 14,
        height: 14,
        borderRadius: 7,
        backgroundColor: COLORS.historyRed,
        borderWidth: 2.5,
        borderColor: COLORS.white,
    },

    // DESKTOP TOP-CENTER PILL
    desktopTopPillWrap: {
        position: "absolute",
        top: 20,
        left: DESKTOP_PANEL_WIDTH + 48,
        right: 24,
        alignItems: "center",
        zIndex: 20,
    },
    desktopTopPill: {
        flexDirection: "row",
        alignItems: "center",
        gap: 9,
        backgroundColor: "rgba(48, 56, 65, 0.92)",
        borderRadius: 999,
        paddingHorizontal: 18,
        paddingVertical: 10,
        ...(Platform.OS === "web"
            ? {
                backdropFilter: "blur(10px)",
                boxShadow: "0 10px 26px rgba(48, 56, 65, 0.24)",
            }
            : {}),
        elevation: 8,
    },
    desktopTopPillText: {
        color: COLORS.white,
        fontSize: 13,
        fontWeight: "700",
        letterSpacing: 0.2,
    },
    pulseDot: {
        width: 9,
        height: 9,
        borderRadius: 5,
    },

    // DESKTOP FLOATING SIDE PANEL
    desktopPanel: {
        position: "absolute",
        top: 20,
        left: 20,
        bottom: 20,
        width: DESKTOP_PANEL_WIDTH,
        maxHeight: "94%",
        backgroundColor: "rgba(255, 255, 255, 0.94)",
        borderRadius: 28,
        borderWidth: 1,
        borderColor: "rgba(255, 255, 255, 0.85)",
        overflow: "hidden",
        zIndex: 25,
        shadowColor: COLORS.dark,
        shadowOpacity: 0.14,
        shadowRadius: 28,
        shadowOffset: { width: 0, height: 12 },
        elevation: 12,
        ...webGlassCard,
    },
    desktopPanelInner: {
        padding: 20,
        gap: 14,
    },
    panelHeaderRow: {
        flexDirection: "row",
        alignItems: "center",
        justifyContent: "space-between",
        gap: 8,
    },
    liveBadge: {
        flexDirection: "row",
        alignItems: "center",
        gap: 6,
        backgroundColor: COLORS.redSoft,
        paddingHorizontal: 11,
        paddingVertical: 5,
        borderRadius: 999,
    },
    pausedBadge: {
        backgroundColor: "#F3F4F6",
    },
    liveBadgeDot: {
        width: 7,
        height: 7,
        borderRadius: 4,
        backgroundColor: COLORS.historyRed,
    },
    liveBadgeText: {
        fontSize: 10,
        fontWeight: "800",
        color: COLORS.historyRed,
        letterSpacing: 0.8,
    },
    syncChip: {
        flexDirection: "row",
        alignItems: "center",
        gap: 4,
        paddingHorizontal: 9,
        paddingVertical: 4,
        borderRadius: 999,
        maxWidth: "46%",
    },
    syncChipOk: {
        backgroundColor: COLORS.tealSoft,
    },
    syncChipWarn: {
        backgroundColor: COLORS.accentSoft,
    },
    syncChipText: {
        fontSize: 10.5,
        fontWeight: "700",
    },

    // USER PILL
    userPill: {
        flexDirection: "row",
        alignItems: "center",
        gap: 12,
        backgroundColor: COLORS.surface,
        borderRadius: 20,
        padding: 12,
        borderWidth: 1,
        borderColor: COLORS.border,
    },
    avatarCircle: {
        width: 44,
        height: 44,
        borderRadius: 22,
        backgroundColor: COLORS.dark,
        borderWidth: 2,
        borderColor: COLORS.teal,
        justifyContent: "center",
        alignItems: "center",
    },
    avatarText: {
        color: COLORS.white,
        fontSize: 17,
        fontWeight: "800",
    },
    userInfoWrap: {
        flex: 1,
    },
    userName: {
        fontSize: 14.5,
        fontWeight: "800",
        color: COLORS.dark,
    },
    userEmail: {
        fontSize: 11.5,
        color: COLORS.muted,
        fontWeight: "500",
        marginTop: 1,
    },
    gpsSignalDot: {
        width: 10,
        height: 10,
        borderRadius: 5,
    },

    // HERO METRICS CARD
    heroStatsCard: {
        backgroundColor: COLORS.dark,
        borderRadius: 22,
        padding: 16,
        gap: 14,
    },
    heroMainStat: {
        alignItems: "flex-start",
    },
    heroLabel: {
        fontSize: 10,
        fontWeight: "800",
        color: COLORS.teal,
        letterSpacing: 1.0,
    },
    heroValueRow: {
        flexDirection: "row",
        alignItems: "baseline",
        gap: 6,
        marginTop: 2,
    },
    heroValue: {
        fontSize: 38,
        fontWeight: "900",
        color: COLORS.white,
        letterSpacing: -1,
    },
    heroUnit: {
        fontSize: 16,
        fontWeight: "700",
        color: COLORS.cream,
    },
    heroSubRow: {
        flexDirection: "row",
        gap: 8,
    },
    miniStatPill: {
        flex: 1,
        flexDirection: "row",
        alignItems: "center",
        justifyContent: "center",
        gap: 5,
        backgroundColor: "rgba(255, 255, 255, 0.09)",
        borderRadius: 999,
        paddingVertical: 8,
        paddingHorizontal: 10,
    },
    miniStatValue: {
        fontSize: 12.5,
        fontWeight: "800",
        color: COLORS.white,
    },
    miniStatLabel: {
        fontSize: 10.5,
        fontWeight: "600",
        color: COLORS.cream,
        opacity: 0.85,
    },

    // COORD BAR
    coordBar: {
        flexDirection: "row",
        alignItems: "center",
        gap: 10,
        backgroundColor: COLORS.surface,
        borderRadius: 18,
        paddingHorizontal: 12,
        paddingVertical: 10,
        borderWidth: 1,
        borderColor: COLORS.border,
    },
    coordIconCircle: {
        width: 32,
        height: 32,
        borderRadius: 16,
        backgroundColor: COLORS.purpleSoft,
        justifyContent: "center",
        alignItems: "center",
    },
    coordLabel: {
        fontSize: 10.5,
        fontWeight: "800",
        color: COLORS.muted,
        letterSpacing: 0.4,
    },
    coordValue: {
        fontSize: 12.5,
        fontWeight: "700",
        color: COLORS.dark,
        marginTop: 1,
    },

    // LEGEND
    legendPill: {
        flexDirection: "row",
        alignItems: "center",
        justifyContent: "space-around",
        backgroundColor: COLORS.surface,
        borderRadius: 999,
        paddingVertical: 8,
        paddingHorizontal: 12,
        borderWidth: 1,
        borderColor: COLORS.border,
    },
    legendItem: {
        flexDirection: "row",
        alignItems: "center",
        gap: 6,
    },
    legendLineRed: {
        width: 16,
        height: 4,
        borderRadius: 2,
        backgroundColor: COLORS.historyRed,
    },
    legendPinPurple: {
        width: 10,
        height: 10,
        borderRadius: 5,
        backgroundColor: COLORS.livePurple,
    },
    legendText: {
        fontSize: 11,
        fontWeight: "700",
        color: COLORS.dark,
    },

    // PILL BUTTONS
    primaryPillBtn: {
        height: 50,
        borderRadius: 999,
        backgroundColor: COLORS.accent,
        flexDirection: "row",
        alignItems: "center",
        justifyContent: "center",
        gap: 8,
        ...(Platform.OS === "web"
            ? {
                cursor: "pointer",
                boxShadow: "0 10px 22px rgba(255, 87, 34, 0.3)",
            }
            : {}),
        elevation: 4,
    },
    primaryPillBtnResume: {
        backgroundColor: COLORS.teal,
        ...(Platform.OS === "web"
            ? { boxShadow: "0 10px 22px rgba(118, 171, 174, 0.35)" }
            : {}),
    },
    primaryPillBtnText: {
        color: COLORS.white,
        fontSize: 14,
        fontWeight: "800",
        letterSpacing: 0.2,
    },
    secondaryBtnRow: {
        flexDirection: "row",
        gap: 10,
    },
    secondaryPillBtn: {
        flex: 1,
        height: 42,
        borderRadius: 999,
        backgroundColor: COLORS.surface,
        borderWidth: 1,
        borderColor: COLORS.border,
        flexDirection: "row",
        alignItems: "center",
        justifyContent: "center",
        gap: 6,
        ...(Platform.OS === "web" ? { cursor: "pointer" } : {}),
    },
    secondaryPillBtnActive: {
        backgroundColor: COLORS.livePurple,
        borderColor: COLORS.livePurple,
    },
    secondaryPillBtnText: {
        fontSize: 12.5,
        fontWeight: "700",
        color: COLORS.dark,
    },
    clearGhostBtn: {
        height: 40,
        borderRadius: 999,
        backgroundColor: COLORS.accentSoft,
        flexDirection: "row",
        alignItems: "center",
        justifyContent: "center",
        gap: 6,
        ...(Platform.OS === "web" ? { cursor: "pointer" } : {}),
    },
    clearGhostBtnText: {
        fontSize: 12,
        fontWeight: "800",
        color: COLORS.accent,
    },

    // CIRCULAR FLOATING MAP BUTTONS
    fabColumn: {
        position: "absolute",
        right: 16,
        bottom: 106,
        gap: 12,
        zIndex: 22,
    },
    fabColumnDesktop: {
        right: 24,
        bottom: 36,
    },
    fab: {
        width: 48,
        height: 48,
        borderRadius: 24,
        backgroundColor: "rgba(255, 255, 255, 0.96)",
        borderWidth: 1,
        borderColor: "rgba(255, 255, 255, 0.9)",
        justifyContent: "center",
        alignItems: "center",
        shadowColor: COLORS.dark,
        shadowOpacity: 0.16,
        shadowRadius: 14,
        shadowOffset: { width: 0, height: 4 },
        elevation: 6,
        ...webButtonShadow,
    },
    fabActivePurple: {
        backgroundColor: COLORS.livePurple,
        borderColor: COLORS.livePurple,
    },

    // MOBILE FLOATING PILL UI
    mobileTopPill: {
        position: "absolute",
        top: Platform.OS === "ios" ? 50 : 14,
        left: 14,
        right: 14,
        flexDirection: "row",
        alignItems: "center",
        gap: 10,
        backgroundColor: "rgba(255, 255, 255, 0.96)",
        borderRadius: 999,
        paddingVertical: 8,
        paddingHorizontal: 12,
        borderWidth: 1,
        borderColor: COLORS.border,
        shadowColor: COLORS.dark,
        shadowOpacity: 0.14,
        shadowRadius: 12,
        shadowOffset: { width: 0, height: 4 },
        elevation: 6,
        zIndex: 20,
    },
    avatarCircleSmall: {
        width: 34,
        height: 34,
        borderRadius: 17,
        backgroundColor: COLORS.dark,
        justifyContent: "center",
        alignItems: "center",
    },
    avatarTextSmall: {
        color: COLORS.white,
        fontSize: 13.5,
        fontWeight: "800",
    },
    mobileUserTitle: {
        fontSize: 12.5,
        fontWeight: "800",
        color: COLORS.dark,
    },
    mobileMetaSub: {
        fontSize: 10.5,
        fontWeight: "600",
        color: COLORS.muted,
    },
    mobileBottomBar: {
        position: "absolute",
        left: 14,
        right: 14,
        bottom: Platform.OS === "ios" ? 24 : 16,
        flexDirection: "row",
        alignItems: "center",
        justifyContent: "space-between",
        backgroundColor: "rgba(255, 255, 255, 0.97)",
        borderRadius: 999,
        paddingLeft: 20,
        paddingRight: 10,
        paddingVertical: 10,
        borderWidth: 1,
        borderColor: COLORS.border,
        shadowColor: COLORS.dark,
        shadowOpacity: 0.16,
        shadowRadius: 18,
        shadowOffset: { width: 0, height: 6 },
        elevation: 10,
        zIndex: 22,
    },
    mobileStatsWrap: {
        justifyContent: "center",
    },
    mobileKmText: {
        fontSize: 18,
        fontWeight: "900",
        color: COLORS.dark,
        letterSpacing: -0.4,
    },
    mobileKmUnit: {
        fontSize: 12,
        fontWeight: "700",
        color: COLORS.muted,
    },
    mobilePtsText: {
        fontSize: 10.5,
        fontWeight: "700",
        color: COLORS.historyRed,
    },
    mobileActionsWrap: {
        flexDirection: "row",
        alignItems: "center",
        gap: 8,
    },
    mobileActionPill: {
        flexDirection: "row",
        alignItems: "center",
        gap: 6,
        height: 40,
        paddingHorizontal: 16,
        borderRadius: 999,
    },
    mobileActionText: {
        color: COLORS.white,
        fontSize: 12.5,
        fontWeight: "800",
    },
    mobileIconBtn: {
        width: 40,
        height: 40,
        borderRadius: 20,
        backgroundColor: COLORS.accentSoft,
        justifyContent: "center",
        alignItems: "center",
    },
});