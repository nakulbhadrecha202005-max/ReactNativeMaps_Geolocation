import { Ionicons } from "@expo/vector-icons";
import * as Location from "expo-location";
import { router } from "expo-router";
import { useEffect, useState } from "react";
import {
    Platform,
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

const Home = ({ onChooseLocation }) => {
    const { width, height } = useWindowDimensions();
    const isDesktop = width >= 768;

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

    const [routeCoords, setRouteCoords] = useState([]);
    const [routeInfo, setRouteInfo] = useState(null);
    const [currentLocation, setCurrentLocation] = useState(null);
    const [gpsStatus, setGpsStatus] = useState("Locating...");

    // Keep pickupCords separate so the green Pickup pin never covers the live marker
    const { pickupCords, droplocationCords } = state;
    const routeOrigin = currentLocation || pickupCords;

    // Live GPS tracking (Web + Android/iOS)
    useEffect(() => {
        let subscription = null;
        let browserWatchId = null;
        let cancelled = false;

        const startTracking = async () => {
            try {
                // WEB TRACKING
                if (Platform.OS === "web") {
                    if (!navigator?.geolocation) {
                        setGpsStatus("Geolocation not supported");
                        return;
                    }

                    const onSuccess = (position) => {
                        if (cancelled) return;
                        setCurrentLocation({
                            latitude: position.coords.latitude,
                            longitude: position.coords.longitude,
                        });
                        setGpsStatus("Live GPS active");
                    };

                    const onHighAccuracyFail = (error) => {
                        console.log("Web High Accuracy Error:", error.message);
                        // Fallback for laptops/PCs without GPS hardware
                        browserWatchId = navigator.geolocation.watchPosition(
                            onSuccess,
                            (err) => {
                                if (!cancelled) {
                                    setGpsStatus(`GPS error: ${err.message}`);
                                }
                            },
                            {
                                enableHighAccuracy: false,
                                maximumAge: 15000,
                                timeout: 20000,
                            }
                        );
                    };

                    navigator.geolocation.getCurrentPosition(
                        onSuccess,
                        onHighAccuracyFail,
                        {
                            enableHighAccuracy: true,
                            maximumAge: 10000,
                            timeout: 12000,
                        }
                    );

                    browserWatchId = navigator.geolocation.watchPosition(
                        onSuccess,
                        (err) => console.log("Web watch error:", err.message),
                        {
                            enableHighAccuracy: true,
                            maximumAge: 5000,
                            timeout: 20000,
                        }
                    );
                    return;
                }

                // ANDROID / IOS TRACKING
                const { status } =
                    await Location.requestForegroundPermissionsAsync();

                if (status !== "granted" || cancelled) {
                    if (!cancelled) setGpsStatus("Location permission denied");
                    return;
                }

                // Fast initial fix before continuous watch kicks in
                const initial = await Location.getCurrentPositionAsync({
                    accuracy: Location.Accuracy.Balanced,
                });
                if (!cancelled && initial?.coords) {
                    setCurrentLocation({
                        latitude: initial.coords.latitude,
                        longitude: initial.coords.longitude,
                    });
                    setGpsStatus("Live GPS active");
                }

                subscription = await Location.watchPositionAsync(
                    {
                        accuracy: Location.Accuracy.High,
                        timeInterval: 3000,
                        distanceInterval: 5,
                    },
                    (location) => {
                        if (cancelled) return;
                        setCurrentLocation({
                            latitude: location.coords.latitude,
                            longitude: location.coords.longitude,
                        });
                        setGpsStatus("Live GPS active");
                    }
                );

                if (cancelled) {
                    subscription.remove();
                }
            } catch (error) {
                console.log("Live Tracking Error:", error);
                if (!cancelled) {
                    setGpsStatus(error?.message || "Live tracking failed");
                }
            }
        };

        startTracking();

        return () => {
            cancelled = true;
            subscription?.remove();
            if (browserWatchId !== null && navigator?.geolocation) {
                navigator.geolocation.clearWatch(browserWatchId);
            }
        };
    }, []);

    // Fetch free road route using OSRM (no API key needed)
    useEffect(() => {
        const controller = new AbortController();

        const fetchFreeRoute = async () => {
            try {
                const url = `https://router.project-osrm.org/route/v1/driving/${routeOrigin.longitude},${routeOrigin.latitude};${droplocationCords.longitude},${droplocationCords.latitude}?overview=full&geometries=geojson`;
                const res = await fetch(url, { signal: controller.signal });
                const data = await res.json();

                if (data.routes && data.routes.length > 0) {
                    const route = data.routes[0];
                    const coords = route.geometry.coordinates.map(
                        ([lng, lat]) => ({
                            latitude: lat,
                            longitude: lng,
                        })
                    );
                    setRouteCoords(coords);
                    setRouteInfo({
                        km: (route.distance / 1000).toFixed(1),
                        min: Math.max(1, Math.round(route.duration / 60)),
                    });
                }
            } catch (error) {
                if (error.name !== "AbortError") {
                    console.log("Free route fetch error:", error);
                }
            }
        };

        fetchFreeRoute();
        return () => controller.abort();
    }, [
        routeOrigin.latitude,
        routeOrigin.longitude,
        droplocationCords.latitude,
        droplocationCords.longitude,
    ]);

    // Leaflet HTML for Web (uses L.divIcon + zIndexOffset so live dot renders ON TOP of pins)
    const leafletPoly = routeCoords.map((c) => [c.latitude, c.longitude]);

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
        }
        
    </style>
</head>
<body>
    <div id="map"></div>

    <script>
        const map = L.map('map', { zoomControl: ${isDesktop} }).setView(
            [${routeOrigin.latitude}, ${routeOrigin.longitude}],
            13
        );

        L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
            attribution: '© OpenStreetMap'
        }).addTo(map);

        const boundsPoints = [];

        // Pickup Marker
        // Pickup Marker (show only when live location is OFF)
${!currentLocation
            ? `
    L.marker([${pickupCords.latitude}, ${pickupCords.longitude}])
        .addTo(map)
        .bindPopup('Pickup Location');

    boundsPoints.push([${pickupCords.latitude}, ${pickupCords.longitude}]);
    `
            : ""
        }

        // Drop Marker
        L.marker([${droplocationCords.latitude}, ${droplocationCords.longitude}])
            .addTo(map)
            .bindPopup('Drop Location');
        boundsPoints.push([${droplocationCords.latitude}, ${droplocationCords.longitude}]);

       // Live Location Marker (solid purple default pin shape, no dot)
        ${currentLocation
            ? `
        const liveIcon = L.divIcon({
            className: '',
            html: '<svg width="28" height="40" viewBox="0 0 32 44" xmlns="http://www.w3.org/2000/svg" style="filter:drop-shadow(0 2px 4px rgba(0,0,0,0.35));"><path d="M16 2 C8.268 2 2 8.268 2 16 C2 26.5 16 42 16 42 C16 42 30 26.5 30 16 C30 8.268 23.732 2 16 2 Z" fill="#7C3AED" stroke="#FFFFFF" stroke-width="2"/></svg>',
            iconSize: [28, 40],
            iconAnchor: [14, 38],
            popupAnchor: [0, -34]
        });

        L.marker([${currentLocation.latitude}, ${currentLocation.longitude}], {
            icon: liveIcon,
            zIndexOffset: 1000
        })
            .addTo(map)
            .bindPopup('Your Live Location');

        boundsPoints.push([${currentLocation.latitude}, ${currentLocation.longitude}]);
        `
            : ""
        }

        // Road Route
        const polyCoords = ${JSON.stringify(leafletPoly)};
        if (polyCoords.length > 0) {
            L.polyline(polyCoords, {
                color: '#1A73E8',
                weight: 5
            }).addTo(map);
        }

        if (boundsPoints.length > 0) {
            map.fitBounds(boundsPoints, { padding: [50, 50], maxZoom: 15 });
        }

        setTimeout(() => map.invalidateSize(), 200);
    </script>
</body>
</html>
`;

    const containerSizing =
        Platform.OS === "web" && isDesktop
            ? { height: Math.max(540, height - 76) }
            : { flex: 1 };

    return (
        <View style={[styles.container, containerSizing]}>
            {/* TOP ROUTE INFO PILL */}
            {routeInfo && (
                <View style={styles.infoBadge}>
                    <Ionicons name="navigate" size={14} color="#76ABAE" />
                    <Text style={styles.infoText} numberOfLines={1}>
                        {currentLocation ? "Live" : "Porbandar"} → Ranavav ·{" "}
                        {routeInfo.km} km (~{routeInfo.min} min)
                    </Text>
                </View>
            )}

            {/* SMALL GPS STATUS PILL (helps verify permission/lock immediately) */}
            <View style={styles.gpsStatusPill}>
                <View
                    style={[
                        styles.gpsStatusDot,
                        {
                            backgroundColor: currentLocation
                                ? "#7C3AED"
                                : "#FF5722",
                        },
                    ]}
                />
                <Text style={styles.gpsStatusText} numberOfLines={1}>
                    {gpsStatus}
                </Text>
            </View>

            {/* MAP LAYER */}
            <View style={styles.mapWrapper}>
                {Platform.OS === "web" ? (
                    <iframe
                        title="GeoMap"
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
                        style={styles.map}
                        initialRegion={pickupCords}
                        showsUserLocation={false}
                        showsMyLocationButton={false}
                    >
                        {!currentLocation && (<Marker
                            coordinate={pickupCords}
                            title="Pickup"
                            description="Porbandar"
                            pinColor="green"
                        />)}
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
                        {currentLocation && (
                            <Marker
                                coordinate={currentLocation}
                                title="Your Current Live Location"
                                description="You are here"
                                pinColor="#7C3AED"
                                zIndex={999}
                            />
                        )}
                    </MapView>
                )}
            </View>

            {/* FLOATING BOTTOM CARD */}
            <View
                style={[
                    styles.bottomCard,
                    isDesktop
                        ? styles.bottomCardDesktop
                        : styles.bottomCardMobile,
                ]}
            >
                {!isDesktop && <View style={styles.dragHandle} />}

                <Text style={styles.heading}>Where are you going?</Text>
                <Text style={styles.subheading}>
                    Pick a destination to view the live route and ETA.
                </Text>

                <TouchableOpacity
                    style={styles.inputButton}
                    activeOpacity={0.8}
                    onPress={() =>
                        router.replace("/Container/Mobile/Screens/Destination")
                    }
                >
                    <View style={styles.inputLeft}>
                        <View style={styles.searchIconWrap}>
                            <Ionicons name="search" size={18} color="#FFFFFF" />
                        </View>
                        <Text style={styles.inputButtonText}>
                            Choose your location
                        </Text>
                    </View>
                    <Ionicons
                        name="arrow-forward"
                        size={18}
                        color="#303841"
                    />
                </TouchableOpacity>
            </View>
        </View>
    );
};

const styles = StyleSheet.create({

    gpsStatusPill: {
        position: "absolute",
        top: 56,
        alignSelf: "center",
        zIndex: 20,
        flexDirection: "row",
        alignItems: "center",
        gap: 6,
        backgroundColor: "rgba(255, 255, 255, 0.94)",
        borderWidth: 1,
        borderColor: "#E2D9CB",
        paddingHorizontal: 12,
        paddingVertical: 5,
        borderRadius: 999,
        elevation: 5,
    },
    gpsStatusDot: {
        width: 8,
        height: 8,
        borderRadius: 4,
    },
    gpsStatusText: {
        fontSize: 11,
        fontWeight: "700",
        color: "#303841",
    },
    liveOuter: {
        width: 24,
        height: 24,
        borderRadius: 12,
        backgroundColor: "rgba(124, 58, 237, 0.25)",
        alignItems: "center",
        justifyContent: "center",
    },
    liveInner: {
        width: 14,
        height: 14,
        borderRadius: 7,
        backgroundColor: "#7C3AED",
        borderWidth: 2.5,
        borderColor: "#FFFFFF",
    },

    container: {
        width: "100%",
        backgroundColor: "#EFE8DD",
        position: "relative",
        overflow: "hidden",
    },
    mapWrapper: {
        flex: 1,
        width: "100%",
        height: "100%",
        minHeight: 0,
    },
    map: {
        flex: 1,
        width: "100%",
        height: "100%",
    },

    // TOP ROUTE PILL
    infoBadge: {
        position: "absolute",
        top: 12,
        alignSelf: "center",
        maxWidth: "92%",
        zIndex: 25,
        flexDirection: "row",
        alignItems: "center",
        gap: 8,
        backgroundColor: "#303841",
        paddingHorizontal: 14,
        paddingVertical: 8,
        borderRadius: 999,
        elevation: 6,
        shadowColor: "#000",
        shadowOpacity: 0.2,
        shadowRadius: 8,
        shadowOffset: { width: 0, height: 3 },
    },
    infoText: {
        color: "#FFFFFF",
        fontSize: 12,
        fontWeight: "700",
    },

    // FLOATING BOTTOM CARD
    bottomCard: {
        position: "absolute",
        backgroundColor: "#FFFFFF",
        borderColor: "#DDD4C6",
        borderWidth: 1,
        zIndex: 30,
        elevation: 12,
        shadowColor: "#303841",
        shadowOpacity: 0.16,
        shadowRadius: 16,
        shadowOffset: { width: 0, height: 4 },
    },
    bottomCardMobile: {
        bottom: 12,
        left: 12,
        right: 12,
        paddingHorizontal: 16,
        paddingTop: 10,
        paddingBottom: 16,
        borderRadius: 20,
    },
    bottomCardDesktop: {
        bottom: 74,
        left: 24,
        width: 390,
        padding: 20,
        borderRadius: 20,
    },
    dragHandle: {
        width: 36,
        height: 4,
        borderRadius: 2,
        backgroundColor: "#DDD4C6",
        alignSelf: "center",
        marginBottom: 10,
    },
    heading: {
        fontSize: 18,
        fontWeight: "800",
        color: "#303841",
        letterSpacing: -0.3,
    },
    subheading: {
        fontSize: 12,
        color: "#6B7280",
        marginTop: 3,
        marginBottom: 12,
    },

    // CHOOSE LOCATION BUTTON
    inputButton: {
        flexDirection: "row",
        alignItems: "center",
        justifyContent: "space-between",
        backgroundColor: "#F8F5F0",
        borderRadius: 14,
        borderWidth: 1.5,
        borderColor: "#DDD4C6",
        paddingVertical: 10,
        paddingHorizontal: 12,
    },
    inputLeft: {
        flexDirection: "row",
        alignItems: "center",
        gap: 12,
    },
    searchIconWrap: {
        width: 34,
        height: 34,
        borderRadius: 10,
        backgroundColor: "#FF5722",
        justifyContent: "center",
        alignItems: "center",
    },
    inputButtonText: {
        fontSize: 14,
        fontWeight: "700",
        color: "#303841",
    },
});

export default Home;