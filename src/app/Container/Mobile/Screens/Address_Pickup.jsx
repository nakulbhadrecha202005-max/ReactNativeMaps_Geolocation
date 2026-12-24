import { Ionicons } from "@expo/vector-icons";
import { useLocalSearchParams, useRouter } from "expo-router";
import { useEffect, useRef, useState } from "react";
import {
    ActivityIndicator,
    Alert,
    Animated,
    minMapHeight,
    PanResponder,
    Platform,
    ScrollView,
    StyleSheet,
    Text,
    TouchableOpacity,
    useWindowDimensions,
    View,
} from "react-native";

const Maps = Platform.OS !== "web" ? require("react-native-maps") : null;
const MapView = Maps?.default || Maps;
const Marker = Maps?.Marker;
const Polyline = Maps?.Polyline;

// 4-Color GeoMap Subscription Palette + Route Blue
const colors = {
    cream: "#EFE8DD",
    teal: "#76ABAE",
    dark: "#303841",
    accent: "#FF5722",
    routeBlue: "#1A73E8",
    white: "#FFFFFF",
    surface: "#FAF8F4",
    surfaceAlt: "#F4EFE6",
    border: "#E2D9CB",
    borderSubtle: "#ECE5D9",
    muted: "#6E7681",
    tealTint: "rgba(118, 171, 174, 0.14)",
    accentTint: "rgba(255, 87, 34, 0.12)",
};

const Address_Pickup = () => {
    const router = useRouter();
    const mapRef = useRef(null);
    const { width, height } = useWindowDimensions();
    const isDesktop = width >= 900;

    // 1. Read URL params passed from router.push
    const params = useLocalSearchParams();

    const initialPickupLat = parseFloat(params.pickupLat);
    const initialPickupLng = parseFloat(params.pickupLng);
    const initialDropLat = parseFloat(params.dropLat);
    const initialDropLng = parseFloat(params.dropLng);

    const [pickup, setPickup] = useState({
        latitude: initialPickupLat,
        longitude: initialPickupLng,
        name: params.pickupName || "Starting Point",
    });

    const [drop, setDrop] = useState({
        latitude: initialDropLat,
        longitude: initialDropLng,
        name: params.dropName || "Destination",
    });

    // Keep state synced if URL params change
    useEffect(() => {
        if (!isNaN(initialPickupLat) && !isNaN(initialPickupLng)) {
            setPickup({
                latitude: initialPickupLat,
                longitude: initialPickupLng,
                name: params.pickupName || "Starting Point",
            });
        }
        if (!isNaN(initialDropLat) && !isNaN(initialDropLng)) {
            setDrop({
                latitude: initialDropLat,
                longitude: initialDropLng,
                name: params.dropName || "Destination",
            });
        }
    }, [
        initialPickupLat,
        initialPickupLng,
        initialDropLat,
        initialDropLng,
        params.pickupName,
        params.dropName,
    ]);

    const hasValidCoords =
        !isNaN(pickup.latitude) &&
        !isNaN(pickup.longitude) &&
        !isNaN(drop.latitude) &&
        !isNaN(drop.longitude);

    const [routeCoords, setRouteCoords] = useState([]);
    const [routeInfo, setRouteInfo] = useState(null); // { km, min, alternativesCount }
    const [loading, setLoading] = useState(false);
    const [errorMsg, setErrorMsg] = useState("");
    const [mapReady, setMapReady] = useState(false);

    // Safe non-zero height even when rendered inside a ScrollView or flex wrapper
    const [measuredHeight, setMeasuredHeight] = useState(0);
    const fallbackHeight = isDesktop
        ? Math.max(580, Math.round(height - 76))
        : Math.max(460, Math.round(height * 0.78));
    const effectiveHeight =
        measuredHeight >= 260 ? measuredHeight : fallbackHeight;

    // Draggable bottom sheet UI state (Mobile only)
    const [sheetState, setSheetState] = useState("collapsed"); // "collapsed" | "half" | "expanded"
    const [isDragging, setIsDragging] = useState(false);

    const topSafeInset = Platform.OS === "ios" ? 54 : 20;
    const expandedH = Math.max(280, Math.round(effectiveHeight - topSafeInset));
    const halfH = Math.min(
        Math.max(270, Math.round(effectiveHeight * 0.54)),
        expandedH - 36
    );
    const collapsedH = Math.min(
        Math.max(176, Math.round(effectiveHeight * 0.3)),
        Math.min(218, halfH - 44)
    );

    const snapRef = useRef({
        collapsed: collapsedH,
        half: halfH,
        expanded: expandedH,
    });
    snapRef.current = {
        collapsed: collapsedH,
        half: halfH,
        expanded: expandedH,
    };

    const currentStateRef = useRef("collapsed");
    const currentHeightRef = useRef(collapsedH);
    const dragStartHeightRef = useRef(collapsedH);
    const dragMovedRef = useRef(false);
    const isDraggingRef = useRef(false);

    const sheetHeight = useRef(new Animated.Value(collapsedH)).current;

    const snapToState = (nextState) => {
        const target = snapRef.current[nextState];
        currentStateRef.current = nextState;
        currentHeightRef.current = target;
        setSheetState(nextState);

        Animated.spring(sheetHeight, {
            toValue: target,
            damping: 22,
            stiffness: 200,
            mass: 0.85,
            useNativeDriver: false,
        }).start();
    };

    // Keep sheet height aligned if viewport height changes (rotation / browser resize)
    useEffect(() => {
        if (isDraggingRef.current) return;
        const target = snapRef.current[currentStateRef.current];
        currentHeightRef.current = target;
        sheetHeight.setValue(target);
    }, [collapsedH, halfH, expandedH, sheetHeight]);

    // Tap handler for drag handle: cycle collapsed -> half -> expanded -> collapsed
    const handleTogglePress = () => {
        const current = currentStateRef.current;
        if (current === "collapsed") {
            snapToState("half");
        } else if (current === "half") {
            snapToState("expanded");
        } else {
            snapToState("collapsed");
        }
    };

    // Built-in PanResponder for smooth vertical shutter dragging
    const panResponder = useRef(
        PanResponder.create({
            onStartShouldSetPanResponder: () => true,
            onMoveShouldSetPanResponder: (_, gesture) =>
                Math.abs(gesture.dy) > Math.abs(gesture.dx) &&
                Math.abs(gesture.dy) > 4,
            onPanResponderTerminationRequest: () => false,
            onPanResponderGrant: () => {
                dragMovedRef.current = false;
                isDraggingRef.current = true;
                setIsDragging(true);
                dragStartHeightRef.current = currentHeightRef.current;
                sheetHeight.stopAnimation((val) => {
                    if (typeof val === "number" && !isNaN(val)) {
                        dragStartHeightRef.current = val;
                    }
                });
            },
            onPanResponderMove: (_, gesture) => {
                if (Math.abs(gesture.dy) > 5) {
                    dragMovedRef.current = true;
                }
                const { collapsed, expanded } = snapRef.current;
                const rawHeight = dragStartHeightRef.current - gesture.dy;
                const clamped = Math.max(
                    collapsed - 18,
                    Math.min(expanded + 12, rawHeight)
                );
                currentHeightRef.current = clamped;
                sheetHeight.setValue(clamped);
            },
            onPanResponderRelease: (_, gesture) => {
                isDraggingRef.current = false;
                setIsDragging(false);

                // Treat slight movement as a tap to expand/collapse
                if (!dragMovedRef.current && Math.abs(gesture.dy) < 6) {
                    handleTogglePress();
                    return;
                }

                const { collapsed, half, expanded } = snapRef.current;
                const finalHeight = dragStartHeightRef.current - gesture.dy;
                const vy = gesture.vy;
                const current = currentStateRef.current;

                // Fast flick gestures
                if (vy < -0.45) {
                    if (current === "collapsed" && finalHeight < half + 40) {
                        snapToState("half");
                    } else {
                        snapToState("expanded");
                    }
                    return;
                }
                if (vy > 0.45) {
                    if (current === "expanded" && finalHeight > half - 40) {
                        snapToState("half");
                    } else {
                        snapToState("collapsed");
                    }
                    return;
                }

                // Slow drag: snap to closest state
                const candidates = [
                    { state: "collapsed", dist: Math.abs(finalHeight - collapsed) },
                    { state: "half", dist: Math.abs(finalHeight - half) },
                    { state: "expanded", dist: Math.abs(finalHeight - expanded) },
                ];
                candidates.sort((a, b) => a.dist - b.dist);
                snapToState(candidates[0].state);
            },
            onPanResponderTerminate: () => {
                isDraggingRef.current = false;
                setIsDragging(false);
                snapToState(currentStateRef.current);
            },
        })
    ).current;

    const handleContainerLayout = (e) => {
        const nextH = e?.nativeEvent?.layout?.height;
        if (nextH && Math.abs(nextH - measuredHeight) > 2) {
            setMeasuredHeight(nextH);
        }
    };

    // Listen for marker drag events from Leaflet iframe on Web
    useEffect(() => {
        if (Platform.OS !== "web") return;

        const handleWebMessage = (event) => {
            const msg = event?.data;
            if (!msg || msg.type !== "MARKER_DRAG") return;

            if (msg.target === "pickup") {
                setPickup({
                    latitude: msg.lat,
                    longitude: msg.lng,
                    name: "Custom Pickup Location",
                });
            } else if (msg.target === "drop") {
                setDrop({
                    latitude: msg.lat,
                    longitude: msg.lng,
                    name: "Custom Destination",
                });
            }
        };

        window.addEventListener("message", handleWebMessage);
        return () => window.removeEventListener("message", handleWebMessage);
    }, []);

    // 2. Fetch shortest driving route from OSRM whenever pickup or drop changes
    useEffect(() => {
        if (!hasValidCoords) return;

        const controller = new AbortController();

        const fetchShortestRoute = async () => {
            try {
                setLoading(true);
                setErrorMsg("");

                const url = `https://router.project-osrm.org/route/v1/driving/${pickup.longitude},${pickup.latitude};${drop.longitude},${drop.latitude}?overview=full&geometries=geojson&alternatives=true`;
                const res = await fetch(url, { signal: controller.signal });
                const data = await res.json();

                if (data.routes && data.routes.length > 0) {
                    const shortest = data.routes.reduce((best, curr) =>
                        curr.distance < best.distance ? curr : best
                    );

                    const coords = shortest.geometry.coordinates.map(
                        ([lng, lat]) => ({
                            latitude: lat,
                            longitude: lng,
                        })
                    );

                    setRouteCoords(coords);
                    setRouteInfo({
                        km: (shortest.distance / 1000).toFixed(1),
                        min: Math.max(1, Math.round(shortest.duration / 60)),
                        alternativesCount: data.routes.length,
                    });
                } else {
                    setErrorMsg("No drivable route found between these locations.");
                }
            } catch (err) {
                if (err.name !== "AbortError") {
                    setErrorMsg("Could not load route. Please check your connection.");
                }
            } finally {
                setLoading(false);
            }
        };

        fetchShortestRoute();
        return () => controller.abort();
    }, [
        pickup.latitude,
        pickup.longitude,
        drop.latitude,
        drop.longitude,
        hasValidCoords,
    ]);

    // Fit Android/iOS map cleanly once both map and route coords are ready
    useEffect(() => {
        if (
            Platform.OS === "web" ||
            !mapReady ||
            !mapRef.current ||
            routeCoords.length < 2
        ) {
            return;
        }

        const timer = setTimeout(() => {
            mapRef.current?.fitToCoordinates(routeCoords, {
                edgePadding: {
                    top: 90,
                    right: 48,
                    bottom: Math.round(collapsedH + 56),
                    left: 48,
                },
                animated: true,
            });
        }, 150);

        return () => clearTimeout(timer);
    }, [mapReady, routeCoords, collapsedH]);

    // Save Location handler -> displays all location & route data in Alert
    const handleSaveLocation = () => {
        const summary =
            `Pickup: ${pickup.name}\n` +
            `Pickup Coords: ${pickup.latitude.toFixed(5)}, ${pickup.longitude.toFixed(5)}\n\n` +
            `Destination: ${drop.name}\n` +
            `Drop Coords: ${drop.latitude.toFixed(5)}, ${drop.longitude.toFixed(5)}` +
            (routeInfo
                ? `\n\nShortest Route: ${routeInfo.km} km (~${routeInfo.min} min)`
                : "");

        if (Platform.OS === "web") {
            window.alert(`Saved Location Details\n\n${summary}`);
        } else {
            Alert.alert("Saved Location Details", summary, [{ text: "OK" }]);
        }
    };

    // Fallback if someone opens this screen without params
    if (!hasValidCoords) {
        return (
            <View style={styles.emptyScreen}>
                <View style={styles.emptyCard}>
                    <View style={styles.emptyIconCircle}>
                        <Ionicons
                            name="map-outline"
                            size={32}
                            color={colors.teal}
                        />
                    </View>
                    <Text style={styles.emptyTitle}>No Route Selected</Text>
                    <Text style={styles.emptySub}>
                        Please choose a pickup and destination location first to
                        preview your optimized route.
                    </Text>
                    <TouchableOpacity
                        style={styles.primaryBtn}
                        activeOpacity={0.85}
                        onPress={() => router.back()}
                    >
                        <Ionicons
                            name="arrow-back"
                            size={18}
                            color={colors.white}
                        />
                        <Text style={styles.primaryBtnText}>Go Back</Text>
                    </TouchableOpacity>
                </View>
            </View>
        );
    }

    // 3. Build Leaflet HTML for Web / Windows Laptop (Google Maps-style draggable pins + Blue route)
    const leafletPoly = routeCoords.map((c) => [c.latitude, c.longitude]);
    const leafletPadTopLeft = isDesktop ? [450, 75] : [45, 90];
    const leafletPadBottomRight = isDesktop
        ? [55, 65]
        : [45, Math.round(collapsedH + 45)];

    const mapHtml = `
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
                    .leaflet-popup-content-wrapper {
                        border-radius: 12px;
                        font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif;
                        color: #303841;
                        box-shadow: 0 8px 24px rgba(48, 56, 65, 0.16);
                    }
                    .leaflet-control-zoom {
                        border: none !important;
                        box-shadow: 0 4px 14px rgba(48, 56, 65, 0.18) !important;
                        border-radius: 12px !important;
                        overflow: hidden;
                    }
                    .leaflet-top.leaflet-left {
                        left: ${isDesktop ? "446px" : "12px"};
                        top: ${isDesktop ? "18px" : "74px"};
                    }
                </style>
            </head>
            <body>
                <div id="map"></div>
                <script>
                    const map = L.map('map', { zoomControl: ${isDesktop} }).setView([${pickup.latitude}, ${pickup.longitude}], 12);

                    const osmLayer = L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
                        attribution: '© OpenStreetMap',
                        maxZoom: 19
                    }).addTo(map);

                    let fallbackLoaded = false;
                    osmLayer.on('tileerror', function() {
                        if (!fallbackLoaded) {
                            fallbackLoaded = true;
                            L.tileLayer('https://{s}.basemaps.cartocdn.com/rastertiles/voyager/{z}/{x}/{y}{r}.png', {
                                attribution: '© OpenStreetMap © CARTO',
                                maxZoom: 19
                            }).addTo(map);
                        }
                    });

                    const makeGooglePin = (fillColor) => L.divIcon({
                        className: 'gmap-pin',
                        html: '<svg width="32" height="42" viewBox="0 0 32 42" fill="none" xmlns="http://www.w3.org/2000/svg" style="filter: drop-shadow(0 3px 5px rgba(0,0,0,0.35));"><path d="M16 1C7.716 1 1 7.716 1 16C1 27.25 16 41 16 41C16 41 31 27.25 31 16C31 7.716 24.284 1 16 1Z" fill="' + fillColor + '" stroke="#FFFFFF" stroke-width="2"/><circle cx="16" cy="16" r="5.5" fill="#FFFFFF"/></svg>',
                        iconSize: [32, 42],
                        iconAnchor: [16, 41],
                        popupAnchor: [0, -38]
                    });

                    const startMarker = L.marker([${pickup.latitude}, ${pickup.longitude}], {
                        icon: makeGooglePin('#0F9D58'),
                        draggable: true
                    })
                        .addTo(map)
                        .bindPopup('<b>Pickup (Drag to adjust)</b><br/>' + ${JSON.stringify(pickup.name)});

                    const endMarker = L.marker([${drop.latitude}, ${drop.longitude}], {
                        icon: makeGooglePin('#EA4335'),
                        draggable: true
                    })
                        .addTo(map)
                        .bindPopup('<b>Destination (Drag to adjust)</b><br/>' + ${JSON.stringify(drop.name)});

                    startMarker.on('dragend', function(e) {
                        const pos = e.target.getLatLng();
                        window.parent.postMessage({ type: 'MARKER_DRAG', target: 'pickup', lat: pos.lat, lng: pos.lng }, '*');
                    });

                    endMarker.on('dragend', function(e) {
                        const pos = e.target.getLatLng();
                        window.parent.postMessage({ type: 'MARKER_DRAG', target: 'drop', lat: pos.lat, lng: pos.lng }, '*');
                    });

                    const polyCoords = ${JSON.stringify(leafletPoly)};
                    if (polyCoords.length > 0) {
                        const line = L.polyline(polyCoords, {
                            color: '#1A73E8',
                            weight: 5.5,
                            opacity: 0.92
                        }).addTo(map);
                        map.fitBounds(line.getBounds(), {
                            paddingTopLeft: ${JSON.stringify(leafletPadTopLeft)},
                            paddingBottomRight: ${JSON.stringify(leafletPadBottomRight)}
                        });
                    } else {
                        const group = L.featureGroup([startMarker, endMarker]);
                        map.fitBounds(group.getBounds(), {
                            paddingTopLeft: ${JSON.stringify(leafletPadTopLeft)},
                            paddingBottomRight: ${JSON.stringify(leafletPadBottomRight)}
                        });
                    }

                    // Ensure Leaflet paints tiles properly after iframe mount/resize
                    setTimeout(function() { map.invalidateSize(); }, 200);
                    window.addEventListener('resize', function() { map.invalidateSize(); });
                </script>
            </body>
        </html>
    `;

    // Normal-flow map wrapper so the root container ALWAYS keeps real non-zero height
    const fallbackMapHeight = isDesktop
        ? Math.max(580, Math.round(height - 76))
        : Math.max(500, Math.round(height - 130));
    const mapHeight =
        measuredHeight >= 260 ? measuredHeight : fallbackMapHeight;

    const renderFullScreenMap = () => (
        <View
            collapsable={false}
            style={[styles.fullMapLayer, { width: "100%", height: mapHeight }]}
            pointerEvents={isDragging ? "none" : "auto"}
        >
            {Platform.OS === "web" ? (
                <iframe
                    title="ShortestRouteMap"
                    srcDoc={mapHtml}
                    referrerPolicy="origin"
                    style={{
                        width: "100%",
                        height: mapHeight,
                        border: "none",
                        display: "block",
                        pointerEvents: isDragging ? "none" : "auto",
                    }}
                />
            ) : (
                <MapView
                    ref={mapRef}
                    style={[styles.screen, { minHeight: mapHeight }]}
                    initialRegion={{
                        latitude: pickup.latitude,
                        longitude: pickup.longitude,
                        latitudeDelta: 0.12,
                        longitudeDelta: 0.12,
                    }}
                    onMapReady={() => setMapReady(true)}
                >
                    <Marker
                        draggable
                        coordinate={{
                            latitude: pickup.latitude,
                            longitude: pickup.longitude,
                        }}
                        title="Pickup (Hold & drag to move)"
                        description={pickup.name}
                        pinColor="green"
                        onDragEnd={(e) => {
                            const { latitude, longitude } =
                                e.nativeEvent.coordinate;
                            setPickup({
                                latitude,
                                longitude,
                                name: "Custom Pickup Location",
                            });
                        }}
                    />
                    <Marker
                        draggable
                        coordinate={{
                            latitude: drop.latitude,
                            longitude: drop.longitude,
                        }}
                        title="Destination (Hold & drag to move)"
                        description={drop.name}
                        pinColor="red"
                        onDragEnd={(e) => {
                            const { latitude, longitude } =
                                e.nativeEvent.coordinate;
                            setDrop({
                                latitude,
                                longitude,
                                name: "Custom Destination",
                            });
                        }}
                    />
                    {routeCoords.length > 0 && (
                        <Polyline
                            coordinates={routeCoords}
                            strokeColor={colors.routeBlue}
                            strokeWidth={5}
                        />
                    )}
                </MapView>
            )}
        </View>
    );

    // Shared: Status Pill text
    const statusLabel = loading
        ? "CALCULATING"
        : errorMsg
            ? "UNAVAILABLE"
            : "SHORTEST ROUTE";

    // Shared: Expanded Location & Route Detail Sections
    const renderTimelineCard = (showFullCoords) => (
        <View style={styles.timelineCard}>
            {/* Pickup */}
            <View style={styles.timelineRow}>
                <View style={styles.indicatorCol}>
                    <View style={styles.pickupRing}>
                        <View style={styles.pickupDot} />
                    </View>
                    <View style={styles.connectorLine} />
                </View>
                <View style={styles.locBlock}>
                    <View style={styles.locHeaderRow}>
                        <Text style={styles.locLabel}>PICKUP LOCATION</Text>
                        {showFullCoords && (
                            <Text style={styles.coordPill}>
                                {pickup.latitude.toFixed(5)},{" "}
                                {pickup.longitude.toFixed(5)}
                            </Text>
                        )}
                    </View>
                    <Text style={styles.locName} numberOfLines={3}>
                        {pickup.name}
                    </Text>
                </View>
            </View>

            <View style={styles.timelineDivider} />

            {/* Destination */}
            <View style={styles.timelineRow}>
                <View style={styles.indicatorCol}>
                    <View style={styles.dropRing}>
                        <View style={styles.dropDot} />
                    </View>
                </View>
                <View style={styles.locBlockLast}>
                    <View style={styles.locHeaderRow}>
                        <Text style={styles.locLabel}>DESTINATION</Text>
                        {showFullCoords && (
                            <Text style={styles.coordPill}>
                                {drop.latitude.toFixed(5)},{" "}
                                {drop.longitude.toFixed(5)}
                            </Text>
                        )}
                    </View>
                    <Text style={styles.locName} numberOfLines={3}>
                        {drop.name}
                    </Text>
                </View>
            </View>
        </View>
    );

    const renderRouteSection = (showAlternativesCard) => {
        if (loading) {
            return (
                <View style={styles.loadingBox}>
                    <ActivityIndicator size="small" color={colors.teal} />
                    <View style={{ flex: 1 }}>
                        <Text style={styles.loadingTitle}>
                            Optimizing route...
                        </Text>
                        <Text style={styles.loadingSub}>
                            Evaluating road paths for shortest distance
                        </Text>
                    </View>
                </View>
            );
        }

        if (errorMsg) {
            return (
                <View style={styles.errorBox}>
                    <View style={styles.errorIconWrap}>
                        <Ionicons
                            name="alert-circle"
                            size={18}
                            color={colors.accent}
                        />
                    </View>
                    <Text style={styles.errorText}>{errorMsg}</Text>
                </View>
            );
        }

        if (!routeInfo) return null;

        return (
            <View style={styles.routeSection}>
                <View style={styles.shortestBanner}>
                    <Ionicons name="sparkles" size={14} color={colors.teal} />
                    <Text style={styles.shortestBannerText}>
                        Shortest practical driving route selected
                        {routeInfo.alternativesCount > 1
                            ? ` from ${routeInfo.alternativesCount} paths`
                            : ""}
                    </Text>
                </View>

                <View style={styles.metricsRow}>
                    <View style={styles.metricCard}>
                        <View style={styles.metricTop}>
                            <View style={styles.metricIconTeal}>
                                <Ionicons
                                    name="navigate"
                                    size={17}
                                    color={colors.teal}
                                />
                            </View>
                            <Text style={styles.metricLabel}>DISTANCE</Text>
                        </View>
                        <Text style={styles.metricValue}>
                            {routeInfo.km}{" "}
                            <Text style={styles.metricUnit}>km</Text>
                        </Text>
                    </View>

                    <View style={styles.metricCard}>
                        <View style={styles.metricTop}>
                            <View style={styles.metricIconAccent}>
                                <Ionicons
                                    name="time-outline"
                                    size={17}
                                    color={colors.accent}
                                />
                            </View>
                            <Text style={styles.metricLabel}>EST. TIME</Text>
                        </View>
                        <Text style={styles.metricValue}>
                            ~{routeInfo.min}{" "}
                            <Text style={styles.metricUnit}>min</Text>
                        </Text>
                    </View>
                </View>

                {showAlternativesCard && (
                    <View style={styles.detailsExtraCard}>
                        <View style={styles.extraHeader}>
                            <Ionicons
                                name="git-branch-outline"
                                size={15}
                                color={colors.dark}
                            />
                            <Text style={styles.extraHeaderText}>
                                Route Breakdown
                            </Text>
                        </View>

                        <View style={styles.extraRow}>
                            <Text style={styles.extraLabel}>Selected Path</Text>
                            <Text style={styles.extraValue}>
                                Shortest Road Route
                            </Text>
                        </View>

                        <View style={styles.extraDivider} />

                        <View style={styles.extraRow}>
                            <Text style={styles.extraLabel}>
                                Alternatives Evaluated
                            </Text>
                            <View style={styles.altCountPill}>
                                <Text style={styles.altCountText}>
                                    {routeInfo.alternativesCount}{" "}
                                    {routeInfo.alternativesCount === 1
                                        ? "route"
                                        : "routes"}
                                </Text>
                            </View>
                        </View>

                        <View style={styles.extraDivider} />

                        <View style={styles.extraRow}>
                            <Text style={styles.extraLabel}>
                                Pickup Coordinates
                            </Text>
                            <Text style={styles.extraMono}>
                                {pickup.latitude.toFixed(5)},{" "}
                                {pickup.longitude.toFixed(5)}
                            </Text>
                        </View>

                        <View style={styles.extraDivider} />

                        <View style={styles.extraRow}>
                            <Text style={styles.extraLabel}>
                                Drop Coordinates
                            </Text>
                            <Text style={styles.extraMono}>
                                {drop.latitude.toFixed(5)},{" "}
                                {drop.longitude.toFixed(5)}
                            </Text>
                        </View>
                    </View>
                )}
            </View>
        );
    };

    // Shared: Action Buttons (Save Location + Change Locations)
    const renderActionButtons = (rowMode = false) => (
        <View style={rowMode ? styles.actionsRow : styles.actionsStack}>
            <TouchableOpacity
                style={[styles.saveBtn, rowMode && { flex: 1 }]}
                activeOpacity={0.85}
                onPress={handleSaveLocation}
            >
                <Ionicons name="bookmark" size={17} color={colors.white} />
                <Text style={styles.primaryBtnText}>Save Location</Text>
            </TouchableOpacity>

            <TouchableOpacity
                style={[styles.secondaryBtn, rowMode && { flex: 1 }]}
                activeOpacity={0.85}
                onPress={() =>
                    router.push("/Container/Mobile/Screens/Destination")
                }
            >
                <Ionicons
                    name="swap-horizontal"
                    size={17}
                    color={colors.dark}
                />
                <Text style={styles.secondaryBtnText}>Change Locations</Text>
            </TouchableOpacity>
        </View>
    );

    // -----------------------------------------------------------------------
    // DESKTOP / WEBSITE LAYOUT (Full-screen Map + Floating Side Panel)
    // -----------------------------------------------------------------------
    if (isDesktop) {
        return (
            <View
                style={[styles.screen, { minHeight: minMapHeight }]}
                onLayout={handleContainerLayout}
            >
                {/* Full-Screen Background Map */}
                {renderFullScreenMap()}

                {/* Floating Route Pill centered over visible map area */}
                {routeInfo && (
                    <View
                        style={styles.desktopFloatingPillWrap}
                        pointerEvents="none"
                    >
                        <View style={styles.desktopFloatingPill}>
                            <View style={styles.floatingDot} />
                            <Text style={styles.floatingPillText}>
                                Shortest Route · {routeInfo.km} km · ~
                                {routeInfo.min} min
                            </Text>
                        </View>
                    </View>
                )}

                {/* Floating Drag Hint at bottom-right of visible map */}
                <View style={styles.desktopDragHint} pointerEvents="none">
                    <Ionicons name="move" size={13} color={colors.dark} />
                    <Text style={styles.dragHintText}>
                        Drag pins on map to set custom location
                    </Text>
                </View>

                {/* Floating Side Panel */}
                <View style={styles.desktopSidePanel}>
                    <View style={styles.desktopPanelHeader}>
                        <View style={styles.topRow}>
                            <TouchableOpacity
                                style={styles.backBtn}
                                onPress={() => router.back()}
                                activeOpacity={0.75}
                            >
                                <Ionicons
                                    name="arrow-back"
                                    size={19}
                                    color={colors.dark}
                                />
                            </TouchableOpacity>

                            <View style={styles.statusBadge}>
                                <View
                                    style={[
                                        styles.statusDot,
                                        errorMsg && {
                                            backgroundColor: colors.accent,
                                        },
                                    ]}
                                />
                                <Text style={styles.statusBadgeText}>
                                    {statusLabel}
                                </Text>
                            </View>
                        </View>

                        <Text style={styles.heading}>Confirm Your Route</Text>
                        <Text style={styles.subheading}>
                            Drag either map pin to fine-tune your pickup or
                            destination anytime.
                        </Text>
                    </View>

                    <ScrollView
                        style={styles.desktopPanelScroll}
                        contentContainerStyle={styles.desktopPanelScrollContent}
                        showsVerticalScrollIndicator={false}
                    >
                        {renderTimelineCard(true)}
                        {renderRouteSection(true)}
                    </ScrollView>

                    <View style={styles.desktopPanelFooter}>
                        {renderActionButtons(false)}
                    </View>
                </View>
            </View>
        );
    }

    // -----------------------------------------------------------------------
    // MOBILE LAYOUT (Full-Screen Map + Draggable 3-State Rapido Bottom Sheet)
    // -----------------------------------------------------------------------
    return (
        <View
            style={[styles.screen, { minHeight: minMapHeight }]}
            onLayout={handleContainerLayout}
        >
            {/* 1. FULL-SCREEN BACKGROUND MAP */}
            {renderFullScreenMap()}

            {/* 2. FLOATING TOP OVERLAY BAR */}
            <View
                style={[
                    styles.mobileTopOverlay,
                    { top: Platform.OS === "ios" ? 48 : 14 },
                ]}
                pointerEvents="box-none"
            >
                <TouchableOpacity
                    style={styles.floatingBackBtn}
                    onPress={() => router.back()}
                    activeOpacity={0.8}
                >
                    <Ionicons
                        name="arrow-back"
                        size={20}
                        color={colors.dark}
                    />
                </TouchableOpacity>

                {sheetState !== "expanded" && (
                    <View style={styles.mobileFloatingPill}>
                        <View
                            style={[
                                styles.floatingDot,
                                errorMsg && { backgroundColor: colors.accent },
                                loading && { backgroundColor: colors.teal },
                            ]}
                        />
                        <Text style={styles.floatingPillText} numberOfLines={1}>
                            {loading
                                ? "Finding shortest route..."
                                : errorMsg
                                    ? "Route unavailable"
                                    : routeInfo
                                        ? `${routeInfo.km} km · ~${routeInfo.min} min`
                                        : "Shortest Route"}
                        </Text>
                    </View>
                )}
            </View>

            {/* 3. DRAGGABLE BOTTOM SHEET (SHUTTER) */}
            <Animated.View
                style={[styles.bottomSheet, { height: sheetHeight }]}
            >
                {/* Floating "Drag pins" hint just above the collapsed sheet */}
                {sheetState === "collapsed" && (
                    <View style={styles.sheetOuterHintWrap} pointerEvents="none">
                        <View style={styles.dragHintPill}>
                            <Ionicons
                                name="move"
                                size={12}
                                color={colors.dark}
                            />
                            <Text style={styles.dragHintText}>
                                Drag pins to adjust location
                            </Text>
                        </View>
                    </View>
                )}

                {/* DRAG HANDLE + SWIPEABLE HEADER ZONE */}
                <View
                    style={styles.sheetHandleZone}
                    {...panResponder.panHandlers}
                >
                    <View style={styles.handleBarRow}>
                        <View style={styles.dragHandle} />
                    </View>

                    {sheetState === "collapsed" ? (
                        /* COLLAPSED STATE HEADER */
                        <View style={styles.collapsedContent}>
                            {/* Compact Pickup -> Destination Strip */}
                            <View style={styles.compactRouteStrip}>
                                <View style={styles.compactPoint}>
                                    <View style={styles.pickupDot} />
                                    <Text
                                        style={styles.compactPlaceText}
                                        numberOfLines={1}
                                    >
                                        {pickup.name}
                                    </Text>
                                </View>

                                <Ionicons
                                    name="arrow-forward"
                                    size={14}
                                    color={colors.muted}
                                />

                                <View style={styles.compactPoint}>
                                    <View style={styles.dropDot} />
                                    <Text
                                        style={styles.compactPlaceText}
                                        numberOfLines={1}
                                    >
                                        {drop.name}
                                    </Text>
                                </View>
                            </View>

                            {/* Compact Distance & ETA Summary Row */}
                            <View style={styles.compactMetricsBar}>
                                <View style={styles.compactMetricGroup}>
                                    {loading ? (
                                        <>
                                            <ActivityIndicator
                                                size="small"
                                                color={colors.teal}
                                            />
                                            <Text
                                                style={
                                                    styles.compactStatusText
                                                }
                                            >
                                                Calculating route...
                                            </Text>
                                        </>
                                    ) : errorMsg ? (
                                        <>
                                            <Ionicons
                                                name="alert-circle"
                                                size={16}
                                                color={colors.accent}
                                            />
                                            <Text
                                                style={
                                                    styles.compactErrorText
                                                }
                                                numberOfLines={1}
                                            >
                                                {errorMsg}
                                            </Text>
                                        </>
                                    ) : routeInfo ? (
                                        <>
                                            <View style={styles.compactStat}>
                                                <Ionicons
                                                    name="navigate"
                                                    size={14}
                                                    color={colors.teal}
                                                />
                                                <Text
                                                    style={
                                                        styles.compactStatValue
                                                    }
                                                >
                                                    {routeInfo.km} km
                                                </Text>
                                            </View>
                                            <View
                                                style={styles.compactDividerDot}
                                            />
                                            <View style={styles.compactStat}>
                                                <Ionicons
                                                    name="time-outline"
                                                    size={14}
                                                    color={colors.accent}
                                                />
                                                <Text
                                                    style={
                                                        styles.compactStatValue
                                                    }
                                                >
                                                    ~{routeInfo.min} min
                                                </Text>
                                            </View>
                                        </>
                                    ) : null}
                                </View>

                                <View style={styles.expandChevronCircle}>
                                    <Ionicons
                                        name="chevron-up"
                                        size={16}
                                        color={colors.dark}
                                    />
                                </View>
                            </View>

                            {/* Swipe-up hint */}
                            <View style={styles.swipeHintRow}>
                                <Text style={styles.swipeHintText}>
                                    Swipe up for route details
                                </Text>
                            </View>
                        </View>
                    ) : (
                        /* HALF-EXPANDED & FULLY EXPANDED HEADER */
                        <View style={styles.expandedHeader}>
                            <View style={styles.expandedHeaderTop}>
                                <View style={styles.statusBadge}>
                                    <View
                                        style={[
                                            styles.statusDot,
                                            errorMsg && {
                                                backgroundColor: colors.accent,
                                            },
                                        ]}
                                    />
                                    <Text style={styles.statusBadgeText}>
                                        {statusLabel}
                                    </Text>
                                </View>

                                <View style={styles.headerRightActions}>
                                    <Text style={styles.collapseLabel}>
                                        {sheetState === "expanded"
                                            ? "Collapse"
                                            : "Expand"}
                                    </Text>
                                    <View style={styles.expandChevronCircle}>
                                        <Ionicons
                                            name={
                                                sheetState === "expanded"
                                                    ? "chevron-down"
                                                    : "chevron-up"
                                            }
                                            size={16}
                                            color={colors.dark}
                                        />
                                    </View>
                                </View>
                            </View>

                            <Text style={styles.sheetTitle}>
                                Confirm Your Route
                            </Text>
                            {sheetState === "expanded" && (
                                <Text style={styles.sheetSubtitle}>
                                    Drag either map pin to fine-tune your pickup
                                    or destination anytime.
                                </Text>
                            )}
                        </View>
                    )}
                </View>

                {/* HALF / EXPANDED SCROLLABLE BODY + FIXED BOTTOM BUTTONS */}
                {sheetState !== "collapsed" && (
                    <>
                        <ScrollView
                            style={styles.sheetBodyScroll}
                            contentContainerStyle={styles.sheetBodyContent}
                            showsVerticalScrollIndicator={false}
                            bounces={true}
                        >
                            {renderTimelineCard(sheetState === "expanded")}
                            {renderRouteSection(sheetState === "expanded")}
                        </ScrollView>

                        <View style={styles.sheetFixedFooter}>
                            {renderActionButtons(true)}
                        </View>
                    </>
                )}
            </Animated.View>
        </View>
    );
};

const styles = StyleSheet.create({
    screen: {
        flex: 1,
        width: "100%",
        backgroundColor: colors.cream,
        position: "relative",
    },

    // FULL-SCREEN NORMAL-FLOW MAP (never collapses to 0px height)
    fullMapLayer: {
        width: "100%",
        position: "relative",
        zIndex: 1,
    },

    // MOBILE TOP FLOATING OVERLAY
    mobileTopOverlay: {
        position: "absolute",
        left: 14,
        right: 14,
        zIndex: 15,
        flexDirection: "row",
        alignItems: "center",
        justifyContent: "space-between",
        gap: 10,
    },
    floatingBackBtn: {
        width: 42,
        height: 42,
        borderRadius: 14,
        backgroundColor: "rgba(255, 255, 255, 0.96)",
        borderWidth: 1,
        borderColor: colors.border,
        justifyContent: "center",
        alignItems: "center",
        shadowColor: colors.dark,
        shadowOpacity: 0.16,
        shadowRadius: 10,
        shadowOffset: { width: 0, height: 3 },
        elevation: 6,
    },
    mobileFloatingPill: {
        flexDirection: "row",
        alignItems: "center",
        gap: 8,
        maxWidth: "78%",
        backgroundColor: "rgba(48, 56, 65, 0.94)",
        borderWidth: 1,
        borderColor: "rgba(239, 232, 221, 0.2)",
        paddingHorizontal: 14,
        paddingVertical: 9,
        borderRadius: 999,
        shadowColor: colors.dark,
        shadowOpacity: 0.22,
        shadowRadius: 12,
        shadowOffset: { width: 0, height: 4 },
        elevation: 6,
    },
    floatingDot: {
        width: 8,
        height: 8,
        borderRadius: 4,
        backgroundColor: colors.accent,
    },
    floatingPillText: {
        color: colors.white,
        fontSize: 12,
        fontWeight: "700",
        letterSpacing: 0.2,
    },

    // DESKTOP FLOATING PILLS
    desktopFloatingPillWrap: {
        position: "absolute",
        top: 22,
        left: 446,
        right: 22,
        zIndex: 15,
        alignItems: "center",
    },
    desktopFloatingPill: {
        flexDirection: "row",
        alignItems: "center",
        justifyContent: "center",
        gap: 8,
        backgroundColor: "rgba(48, 56, 65, 0.94)",
        borderWidth: 1,
        borderColor: "rgba(239, 232, 221, 0.2)",
        paddingHorizontal: 16,
        paddingVertical: 10,
        borderRadius: 999,
        shadowColor: colors.dark,
        shadowOpacity: 0.22,
        shadowRadius: 14,
        shadowOffset: { width: 0, height: 4 },
        elevation: 6,
    },
    desktopDragHint: {
        position: "absolute",
        bottom: 24,
        right: 24,
        zIndex: 15,
        flexDirection: "row",
        alignItems: "center",
        gap: 6,
        backgroundColor: "rgba(255, 255, 255, 0.94)",
        borderWidth: 1,
        borderColor: colors.border,
        paddingHorizontal: 13,
        paddingVertical: 8,
        borderRadius: 999,
        shadowColor: colors.dark,
        shadowOpacity: 0.14,
        shadowRadius: 10,
        shadowOffset: { width: 0, height: 3 },
        elevation: 5,
    },

    // DESKTOP FLOATING SIDE PANEL
    desktopSidePanel: {
        position: "absolute",
        top: 20,
        left: 20,
        bottom: 20,
        width: 406,
        zIndex: 20,
        backgroundColor: colors.white,
        borderRadius: 24,
        borderWidth: 1,
        borderColor: colors.border,
        shadowColor: colors.dark,
        shadowOpacity: 0.14,
        shadowRadius: 26,
        shadowOffset: { width: 0, height: 10 },
        elevation: 10,
        overflow: "hidden",
    },
    desktopPanelHeader: {
        paddingHorizontal: 22,
        paddingTop: 22,
        paddingBottom: 14,
        borderBottomWidth: 1,
        borderBottomColor: colors.borderSubtle,

    },
    desktopPanelScroll: {
        flex: 1,
    },
    desktopPanelScrollContent: {
        padding: 20,
        gap: 14,
    },
    desktopPanelFooter: {
        paddingHorizontal: 20,
        paddingTop: 12,
        paddingBottom: 18,
        backgroundColor: colors.white,
        borderTopWidth: 1,
        borderTopColor: colors.borderSubtle,
    },

    // MOBILE DRAGGABLE BOTTOM SHEET
    bottomSheet: {
        position: "absolute",
        left: 0,
        right: 0,
        bottom: -10,
        zIndex: 25,
        backgroundColor: colors.white,
        borderTopLeftRadius: 28,
        borderTopRightRadius: 28,
        borderTopWidth: 1,
        borderLeftWidth: 1,
        borderRightWidth: 1,
        borderColor: colors.border,
        shadowColor: colors.dark,

        shadowOpacity: 0.2,
        shadowRadius: 24,
        shadowOffset: { width: 0, height: -6 },
        elevation: 18,
    },
    sheetOuterHintWrap: {
        position: "absolute",
        top: -40,

        left: 0,
        right: 0,
        alignItems: "center",
    },
    dragHintPill: {
        flexDirection: "row",
        alignItems: "center",
        gap: 6,
        backgroundColor: "rgba(255, 255, 255, 0.94)",
        borderWidth: 1,
        borderColor: colors.border,
        paddingHorizontal: 12,
        paddingVertical: 6,

        borderRadius: 999,
        shadowColor: colors.dark,
        shadowOpacity: 0.14,
        shadowRadius: 8,
        shadowOffset: { width: 0, height: 2 },
        elevation: 4,
    },
    dragHintText: {
        color: colors.dark,
        fontSize: 11,
        fontWeight: "700",
    },
    sheetHandleZone: {
        paddingHorizontal: 18,
        paddingTop: 10,
        paddingBottom: 12,
        ...(Platform.OS === "web"
            ? {
                cursor: "grab",
                userSelect: "none",
                touchAction: "none",
            }
            : {}),
    },
    handleBarRow: {
        alignItems: "center",
        paddingBottom: 10,
    },
    dragHandle: {
        width: 44,
        height: 5,
        borderRadius: 3,
        backgroundColor: colors.border,
    },

    // COLLAPSED STATE CONTENT
    collapsedContent: {
        gap: 9,
    },
    compactRouteStrip: {
        flexDirection: "row",
        alignItems: "center",
        gap: 8,
        backgroundColor: colors.surface,

        borderWidth: 1,
        borderColor: colors.borderSubtle,
        borderRadius: 14,
        paddingHorizontal: 12,
        paddingVertical: 9,

    },
    compactPoint: {
        flex: 1,
        flexDirection: "row",
        alignItems: "center",

        gap: 7,
    },
    compactPlaceText: {
        flex: 1,
        fontSize: 13,
        fontWeight: "700",
        color: colors.dark,

    },
    compactMetricsBar: {
        flexDirection: "row",
        alignItems: "center",
        justifyContent: "space-between",

        backgroundColor: colors.cream,
        borderRadius: 14,
        paddingLeft: 14,
        paddingRight: 8,
        paddingVertical: 7,
    },
    compactMetricGroup: {
        flexDirection: "row",
        alignItems: "center",
        gap: 10,
        flex: 1,

    },
    compactStat: {
        flexDirection: "row",
        alignItems: "center",
        gap: 5,
    },
    compactStatValue: {
        fontSize: 14,
        fontWeight: "800",
        color: colors.dark,
    },
    compactDividerDot: {
        width: 4,
        height: 4,
        borderRadius: 2,
        backgroundColor: colors.muted,
    },
    compactStatusText: {
        fontSize: 12,
        fontWeight: "600",
        color: colors.dark,
    },
    compactErrorText: {
        fontSize: 12,
        fontWeight: "600",
        color: colors.accent,
        flex: 1,
    },
    expandChevronCircle: {
        width: 30,
        height: 30,
        borderRadius: 10,
        backgroundColor: colors.white,
        borderWidth: 1,
        borderColor: colors.border,
        justifyContent: "center",
        alignItems: "center",
    },
    swipeHintRow: {
        alignItems: "center",
    },
    swipeHintText: {
        fontSize: 11,
        fontWeight: "700",
        color: colors.muted,
        letterSpacing: 0.2,
    },

    // HALF & EXPANDED HEADER
    expandedHeader: {
        paddingBottom: 10,
        borderBottomWidth: 1,
        borderBottomColor: colors.borderSubtle,
    },
    expandedHeaderTop: {
        flexDirection: "row",
        alignItems: "center",
        justifyContent: "space-between",
        marginBottom: 10,
    },
    headerRightActions: {
        flexDirection: "row",
        alignItems: "center",
        gap: 6,
    },
    collapseLabel: {
        fontSize: 11,
        fontWeight: "700",
        color: colors.muted,
    },
    sheetTitle: {
        fontSize: 21,
        fontWeight: "800",
        color: colors.dark,
        letterSpacing: -0.4,
    },
    sheetSubtitle: {
        fontSize: 12,
        color: colors.muted,
        lineHeight: 17,
        marginTop: 4,
    },
    sheetBodyScroll: {
        flex: 1,
    },
    sheetBodyContent: {
        paddingHorizontal: 18,
        paddingTop: 14,
        paddingBottom: 16,
        gap: 14,
    },
    sheetFixedFooter: {
        paddingHorizontal: 18,
        paddingTop: 12,
        paddingBottom: Platform.OS === "ios" ? 24 : 16,
        backgroundColor: colors.white,
        borderTopWidth: 1,
        borderTopColor: colors.borderSubtle,
    },

    // SHARED HEADER ELEMENTS
    topRow: {
        flexDirection: "row",
        alignItems: "center",
        justifyContent: "space-between",
        marginBottom: 14,
    },
    backBtn: {
        width: 40,
        height: 40,
        borderRadius: 12,
        backgroundColor: colors.surface,
        borderWidth: 1,
        borderColor: colors.border,
        justifyContent: "center",
        alignItems: "center",
    },
    statusBadge: {
        flexDirection: "row",
        alignItems: "center",
        gap: 7,
        backgroundColor: colors.dark,
        paddingHorizontal: 12,
        paddingVertical: 6,
        borderRadius: 999,
    },
    statusDot: {
        width: 7,
        height: 7,
        borderRadius: 4,
        backgroundColor: colors.teal,
    },
    statusBadgeText: {
        color: colors.cream,
        fontSize: 10,
        fontWeight: "800",
        letterSpacing: 1.0,
    },
    heading: {
        fontSize: 23,
        fontWeight: "800",
        color: colors.dark,
        letterSpacing: -0.5,
    },
    subheading: {
        fontSize: 13,
        color: colors.muted,
        lineHeight: 18,
        marginTop: 4,
    },

    // PICKUP & DESTINATION TIMELINE
    timelineCard: {
        backgroundColor: colors.surface,
        borderRadius: 18,
        borderWidth: 1,
        borderColor: colors.borderSubtle,
        padding: 15,
    },
    timelineRow: {
        flexDirection: "row",
        gap: 12,
    },
    indicatorCol: {
        alignItems: "center",
        width: 24,
        paddingTop: 2,
    },
    pickupRing: {
        width: 22,
        height: 22,
        borderRadius: 11,
        backgroundColor: colors.tealTint,
        justifyContent: "center",
        alignItems: "center",
    },
    pickupDot: {
        width: 9,
        height: 9,
        borderRadius: 5,
        backgroundColor: colors.teal,
    },
    connectorLine: {
        width: 2,
        flex: 1,
        minHeight: 30,
        backgroundColor: colors.border,
        marginVertical: 4,
        borderRadius: 1,
    },
    dropRing: {
        width: 22,
        height: 22,
        borderRadius: 11,
        backgroundColor: colors.accentTint,
        justifyContent: "center",
        alignItems: "center",
    },
    dropDot: {
        width: 9,
        height: 9,
        borderRadius: 5,
        backgroundColor: colors.accent,
    },
    locBlock: {
        flex: 1,
        paddingBottom: 12,
    },
    locBlockLast: {
        flex: 1,
        paddingTop: 2,
    },
    locHeaderRow: {
        flexDirection: "row",
        alignItems: "center",
        justifyContent: "space-between",
        flexWrap: "wrap",
        gap: 6,
        marginBottom: 4,
    },
    locLabel: {
        fontSize: 10,
        fontWeight: "800",
        color: colors.muted,
        letterSpacing: 0.9,
    },
    coordPill: {
        fontSize: 10,
        fontWeight: "600",
        color: colors.muted,
        backgroundColor: colors.surfaceAlt,
        paddingHorizontal: 7,
        paddingVertical: 2,
        borderRadius: 6,
    },
    locName: {
        fontSize: 14,
        fontWeight: "700",
        color: colors.dark,
        lineHeight: 20,
    },
    timelineDivider: {
        height: 1,
        backgroundColor: colors.borderSubtle,
        marginLeft: 36,
        marginBottom: 12,
    },

    // ROUTE INFO
    routeSection: {
        gap: 12,
    },
    shortestBanner: {
        flexDirection: "row",
        alignItems: "center",
        gap: 8,
        backgroundColor: colors.tealTint,
        borderWidth: 1,
        borderColor: "rgba(118, 171, 174, 0.28)",
        borderRadius: 12,
        paddingHorizontal: 12,
        paddingVertical: 9,
    },
    shortestBannerText: {
        flex: 1,
        fontSize: 12,
        fontWeight: "700",
        color: colors.dark,
    },
    metricsRow: {
        flexDirection: "row",
        gap: 12,
    },
    metricCard: {
        flex: 1,
        backgroundColor: colors.surface,
        borderRadius: 16,
        borderWidth: 1,
        borderColor: colors.borderSubtle,
        padding: 14,
    },
    metricTop: {
        flexDirection: "row",
        alignItems: "center",
        gap: 8,
        marginBottom: 8,
    },
    metricIconTeal: {
        width: 30,
        height: 30,
        borderRadius: 10,
        backgroundColor: colors.tealTint,
        justifyContent: "center",
        alignItems: "center",
    },
    metricIconAccent: {
        width: 30,
        height: 30,
        borderRadius: 10,
        backgroundColor: colors.accentTint,
        justifyContent: "center",
        alignItems: "center",
    },
    metricLabel: {
        fontSize: 10,
        fontWeight: "800",
        color: colors.muted,
        letterSpacing: 0.9,
    },
    metricValue: {
        fontSize: 21,
        fontWeight: "800",
        color: colors.dark,
        letterSpacing: -0.5,
    },
    metricUnit: {
        fontSize: 13,
        fontWeight: "700",
        color: colors.muted,
    },

    // EXPANDED ROUTE BREAKDOWN CARD
    detailsExtraCard: {
        backgroundColor: colors.surface,
        borderRadius: 16,
        borderWidth: 1,
        borderColor: colors.borderSubtle,
        padding: 15,
        gap: 10,
    },
    extraHeader: {
        flexDirection: "row",
        alignItems: "center",
        gap: 7,
        marginBottom: 2,
    },
    extraHeaderText: {
        fontSize: 12,
        fontWeight: "800",
        color: colors.dark,
        letterSpacing: 0.3,
    },
    extraRow: {
        flexDirection: "row",
        alignItems: "center",
        justifyContent: "space-between",
        gap: 10,
    },
    extraLabel: {
        fontSize: 12,
        color: colors.muted,
        fontWeight: "600",
    },
    extraValue: {
        fontSize: 12,
        color: colors.dark,
        fontWeight: "700",
    },
    extraMono: {
        fontSize: 11,
        color: colors.dark,
        fontWeight: "600",
    },
    extraDivider: {
        height: 1,
        backgroundColor: colors.borderSubtle,
    },
    altCountPill: {
        backgroundColor: colors.tealTint,
        paddingHorizontal: 9,
        paddingVertical: 3,
        borderRadius: 999,
    },
    altCountText: {
        fontSize: 11,
        fontWeight: "700",
        color: colors.dark,
    },

    // LOADING & ERROR
    loadingBox: {
        flexDirection: "row",
        alignItems: "center",
        gap: 12,
        backgroundColor: colors.surface,
        borderRadius: 16,
        borderWidth: 1,
        borderColor: colors.borderSubtle,
        padding: 16,
    },
    loadingTitle: {
        fontSize: 13,
        fontWeight: "700",
        color: colors.dark,
    },
    loadingSub: {
        fontSize: 11,
        color: colors.muted,
        marginTop: 2,
    },
    errorBox: {
        flexDirection: "row",
        alignItems: "center",
        gap: 10,
        backgroundColor: colors.accentTint,
        borderWidth: 1,
        borderColor: "rgba(255, 87, 34, 0.25)",
        borderRadius: 14,
        padding: 14,
    },
    errorIconWrap: {
        width: 30,
        height: 30,
        borderRadius: 9,
        backgroundColor: colors.white,
        justifyContent: "center",
        alignItems: "center",
    },
    errorText: {
        flex: 1,
        fontSize: 12,
        fontWeight: "600",
        color: colors.dark,
        lineHeight: 17,
    },

    // ACTION BUTTONS
    actionsStack: {
        gap: 10,
    },
    actionsRow: {
        flexDirection: "row",
        gap: 10,
    },
    saveBtn: {
        flexDirection: "row",
        alignItems: "center",
        justifyContent: "center",
        gap: 7,
        backgroundColor: colors.accent,
        height: 48,
        borderRadius: 14,
        shadowColor: colors.accent,
        shadowOpacity: 0.22,
        shadowRadius: 10,
        shadowOffset: { width: 0, height: 4 },
        elevation: 3,
    },
    primaryBtn: {
        flexDirection: "row",
        alignItems: "center",
        justifyContent: "center",
        gap: 8,
        backgroundColor: colors.accent,
        height: 50,
        borderRadius: 14,
        width: "100%",
    },
    primaryBtnText: {
        color: colors.white,
        fontSize: 13.5,
        fontWeight: "800",
        letterSpacing: 0.2,
    },
    secondaryBtn: {
        flexDirection: "row",
        alignItems: "center",
        justifyContent: "center",
        gap: 7,
        backgroundColor: colors.surface,
        borderWidth: 1,
        borderColor: colors.border,
        height: 48,
        borderRadius: 14,
    },
    secondaryBtnText: {
        color: colors.dark,
        fontSize: 13.5,
        fontWeight: "700",
    },

    // EMPTY FALLBACK
    emptyScreen: {
        flex: 1,
        backgroundColor: colors.cream,
        justifyContent: "center",
        alignItems: "center",
        padding: 20,
    },
    emptyCard: {
        width: "100%",
        maxWidth: 390,
        backgroundColor: colors.white,
        borderRadius: 24,
        borderWidth: 1,
        borderColor: colors.border,
        padding: 28,
        alignItems: "center",
        shadowColor: colors.dark,
        shadowOpacity: 0.06,
        shadowRadius: 18,
        shadowOffset: { width: 0, height: 6 },
        elevation: 3,
    },
    emptyIconCircle: {
        width: 60,
        height: 60,
        borderRadius: 18,
        backgroundColor: colors.tealTint,
        justifyContent: "center",
        alignItems: "center",
        marginBottom: 14,
    },
    emptyTitle: {
        fontSize: 20,
        fontWeight: "800",
        color: colors.dark,
        letterSpacing: -0.3,
    },
    emptySub: {
        fontSize: 13,
        color: colors.muted,
        textAlign: "center",
        lineHeight: 19,
        marginTop: 6,
        marginBottom: 20,
    },
});

export default Address_Pickup;