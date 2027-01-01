
import { Ionicons } from "@expo/vector-icons";
import { useRouter } from "expo-router";
import { useEffect, useState } from "react";
import {
    ActivityIndicator,
    ScrollView,
    StyleSheet,
    Text,
    Platform,
    TextInput,
    TouchableOpacity,
    useWindowDimensions,
    View,
} from "react-native";

import { showError } from "../../Helper/Helper";
import MapComponent from "../../../../components/Maps/MapComponent";
import useCurrentLocation from "../../Hooks/useCurrentLocation";

const LOCATIONIQ_KEY = "pk.5de0716196e310e3da5fb75cdf4a78d3";
const OSRM_URL = "https://router.project-osrm.org/route/v1/driving";

export default function Destination() {
    const router = useRouter();
    const { width, height } = useWindowDimensions();

    const isDesktop = width >= 768;
    const mobileMapHeight = Math.round(height * 0.7);

    // Current GPS location
    const {
        location: liveLocation,
        loading: locationLoading,
        error: locationError,
    } = useCurrentLocation();

    // Selected locations
    const [pickup, setPickup] = useState(null);
    const [destination, setDestination] = useState(null);

    // Input values
    const [pickupText, setPickupText] = useState("");
    const [dropText, setDropText] = useState("");

    // Search states
    const [activeField, setActiveField] = useState(null);
    const [suggestions, setSuggestions] = useState([]);
    const [searching, setSearching] = useState(false);

    // Road route
    const [routeCoordinates, setRouteCoordinates] = useState([]);
    const [routeLoading, setRouteLoading] = useState(false);

    // Automatically set current GPS as pickup
    useEffect(() => {
        if (!liveLocation) return;

        setPickup((previous) => {
            if (previous) return previous;

            return {
                latitude: liveLocation.latitude,
                longitude: liveLocation.longitude,
                address: "Current Location",
            };
        });

        setPickupText((previous) =>
            previous || "Current Location"
        );
    }, [liveLocation]);

    // Search locations using LocationIQ
    useEffect(() => {
        const query =
            activeField === "pickup"
                ? pickupText
                : activeField === "drop"
                    ? dropText
                    : "";

        if (!activeField || query.trim().length < 2) {
            setSuggestions([]);
            setSearching(false);
            return;
        }

        const controller = new AbortController();

        const timer = setTimeout(async () => {
            try {
                setSearching(true);

                const url =
                    `https://api.locationiq.com/v1/autocomplete` +
                    `?key=${LOCATIONIQ_KEY}` +
                    `&q=${encodeURIComponent(query.trim())}` +
                    `&limit=6&dedupe=1`;

                const response = await fetch(url, {
                    signal: controller.signal,
                });

                if (!response.ok) {
                    throw new Error("Location search failed");
                }

                const data = await response.json();

                if (Array.isArray(data)) {
                    setSuggestions(
                        data
                            .filter(
                                (item) =>
                                    Number.isFinite(Number(item.lat)) &&
                                    Number.isFinite(Number(item.lon))
                            )
                            .map((item, index) => ({
                                id: `${item.place_id || index}-${index}`,
                                display_name: item.display_name,
                                short_name:
                                    item.display_place ||
                                    item.display_name
                                        .split(",")
                                        .slice(0, 2)
                                        .join(","),
                                lat: Number(item.lat),
                                lon: Number(item.lon),
                            }))
                    );
                } else {
                    setSuggestions([]);
                }
            } catch (error) {
                if (error.name !== "AbortError") {
                    console.log("LocationIQ error:", error);
                    setSuggestions([]);
                }
            } finally {
                if (!controller.signal.aborted) {
                    setSearching(false);
                }
            }
        }, 400);

        return () => {
            clearTimeout(timer);
            controller.abort();
        };
    }, [pickupText, dropText, activeField]);

    // Select searched location
    const handleSelectSuggestion = (item) => {
        const selected = {
            latitude: item.lat,
            longitude: item.lon,
            address: item.short_name,
        };

        if (activeField === "pickup") {
            setPickup(selected);
            setPickupText(item.short_name);
        }

        if (activeField === "drop") {
            setDestination(selected);
            setDropText(item.short_name);
        }

        setSuggestions([]);
        setActiveField(null);
    };

    // Update pickup after dragging marker
    const handlePickupChange = (coordinate) => {
        setPickup({
            latitude: coordinate.latitude,
            longitude: coordinate.longitude,
            address: "Custom Pickup Location",
        });

        setPickupText("Custom Pickup Location");
        setSuggestions([]);
        setActiveField(null);
    };

    // Update destination after dragging marker
    const handleDestinationChange = (coordinate) => {
        setDestination({
            latitude: coordinate.latitude,
            longitude: coordinate.longitude,
            address: "Custom Destination",
        });

        setDropText("Custom Destination");
        setSuggestions([]);
        setActiveField(null);
    };

    // Use current GPS as pickup
    const handleUseCurrentLocation = () => {
        if (!liveLocation) {
            showError("Current location is not available yet.");
            return;
        }

        const current = {
            latitude: liveLocation.latitude,
            longitude: liveLocation.longitude,
            address: "Current Location",
        };

        setPickup(current);
        setPickupText("Current Location");

        setSuggestions([]);
        setActiveField(null);
    };

    // Get actual road route from OSRM
    useEffect(() => {
        if (!pickup || !destination) {
            setRouteCoordinates([]);
            setRouteLoading(false);
            return;
        }

        const controller = new AbortController();

        const getRoute = async () => {
            try {
                setRouteLoading(true);
                setRouteCoordinates([]);

                const url =
                    `${OSRM_URL}/` +
                    `${pickup.longitude},${pickup.latitude};` +
                    `${destination.longitude},${destination.latitude}` +
                    `?overview=full&geometries=geojson`;

                const response = await fetch(url, {
                    signal: controller.signal,
                });

                if (!response.ok) {
                    throw new Error("Unable to calculate route");
                }

                const data = await response.json();

                if (
                    data.code === "Ok" &&
                    data.routes?.length > 0
                ) {
                    // OSRM returns [longitude, latitude].
                    // Maps require { latitude, longitude }.
                    const points = data.routes[0].geometry.coordinates.map(
                        ([longitude, latitude]) => ({
                            latitude,
                            longitude,
                        })
                    );

                    setRouteCoordinates(points);
                } else {
                    throw new Error("No driving route found.");
                }
            } catch (error) {
                if (error.name !== "AbortError") {
                    console.log("Route error:", error);
                    setRouteCoordinates([]);
                }
            } finally {
                if (!controller.signal.aborted) {
                    setRouteLoading(false);
                }
            }
        };

        getRoute();

        return () => controller.abort();
    }, [pickup, destination]);

    // Confirm route
    const handleConfirm = () => {
        if (!pickup) {
            showError("Please select your pickup location.");
            return;
        }

        if (!destination) {
            showError("Please select your destination.");
            return;
        }

        router.push({
            pathname: "/Container/Mobile/Screens/RouteTrackingScreen",
            params: {
                pickupLat: String(pickup.latitude),
                pickupLng: String(pickup.longitude),
                pickupName: pickup.address,

                dropLat: String(destination.latitude),
                dropLng: String(destination.longitude),
                dropName: destination.address,
            },
        });
    };

    return (
        <View style={styles.screen}>
            <ScrollView
                style={styles.scroll}
                contentContainerStyle={[
                    styles.scrollContent,
                    isDesktop && styles.desktopContent,
                ]}
                showsVerticalScrollIndicator={false}
                keyboardShouldPersistTaps="handled"
            >
                <View
                    style={[
                        styles.mainContainer,
                        isDesktop && styles.mainContainerDesktop,
                    ]}
                >
                    {/* LOCATION FORM */}
                    <View
                        style={[
                            styles.card,
                            isDesktop && styles.cardDesktop,
                        ]}
                    >
                        {/* HEADER */}
                        <View style={styles.header}>
                            <TouchableOpacity
                                style={styles.backBtn}
                                onPress={() => router.back()}
                            >
                                <Ionicons
                                    name="arrow-back"
                                    size={20}
                                    color="#303841"
                                />
                            </TouchableOpacity>

                            <View style={{ flex: 1 }}>
                                <Text style={styles.title}>
                                    Choose Location
                                </Text>

                                <Text style={styles.subtitle}>
                                    Select pickup and destination
                                </Text>
                            </View>
                        </View>

                        {/* CURRENT LOCATION */}
                        <TouchableOpacity
                            style={styles.currentLocationBtn}
                            onPress={handleUseCurrentLocation}
                            disabled={!liveLocation}
                        >
                            {locationLoading ? (
                                <ActivityIndicator
                                    size="small"
                                    color="#0F9D58"
                                />
                            ) : (
                                <Ionicons
                                    name="locate"
                                    size={20}
                                    color="#0F9D58"
                                />
                            )}

                            <View style={{ flex: 1 }}>
                                <Text style={styles.currentLocationTitle}>
                                    Use current location
                                </Text>

                                <Text style={styles.currentLocationSubtitle}>
                                    {locationLoading
                                        ? "Fetching GPS location..."
                                        : liveLocation
                                            ? "GPS location available"
                                            : locationError ||
                                            "Location unavailable"}
                                </Text>
                            </View>
                        </TouchableOpacity>

                        {/* PICKUP */}
                        <Text style={styles.label}>
                            PICKUP LOCATION
                        </Text>

                        <View
                            style={[
                                styles.inputBox,
                                activeField === "pickup" &&
                                styles.inputFocused,
                            ]}
                        >
                            <Ionicons
                                name="radio-button-on"
                                size={18}
                                color="#0F9D58"
                            />

                            <TextInput
                                style={styles.input}
                                placeholder="Search pickup location"
                                placeholderTextColor="#9CA3AF"
                                value={pickupText}
                                onFocus={() => setActiveField("pickup")}
                                onChangeText={(text) => {
                                    setPickupText(text);
                                    setPickup(null);
                                    setActiveField("pickup");
                                }}
                            />

                            {pickupText.length > 0 && (
                                <TouchableOpacity
                                    onPress={() => {
                                        setPickupText("");
                                        setPickup(null);
                                        setSuggestions([]);
                                    }}
                                >
                                    <Ionicons
                                        name="close-circle"
                                        size={19}
                                        color="#9CA3AF"
                                    />
                                </TouchableOpacity>
                            )}
                        </View>

                        {/* DESTINATION */}
                        <Text style={styles.label}>
                            DESTINATION
                        </Text>

                        <View
                            style={[
                                styles.inputBox,
                                activeField === "drop" &&
                                styles.inputFocused,
                            ]}
                        >
                            <Ionicons
                                name="location"
                                size={18}
                                color="#FF5722"
                            />

                            <TextInput
                                style={styles.input}
                                placeholder="Search destination"
                                placeholderTextColor="#9CA3AF"
                                value={dropText}
                                onFocus={() => setActiveField("drop")}
                                onChangeText={(text) => {
                                    setDropText(text);
                                    setDestination(null);
                                    setActiveField("drop");
                                }}
                            />

                            {dropText.length > 0 && (
                                <TouchableOpacity
                                    onPress={() => {
                                        setDropText("");
                                        setDestination(null);
                                        setSuggestions([]);
                                    }}
                                >
                                    <Ionicons
                                        name="close-circle"
                                        size={19}
                                        color="#9CA3AF"
                                    />
                                </TouchableOpacity>
                            )}
                        </View>

                        {/* SEARCH LOADING */}
                        {searching && (
                            <View style={styles.loadingRow}>
                                <ActivityIndicator
                                    size="small"
                                    color="#76ABAE"
                                />

                                <Text style={styles.loadingText}>
                                    Searching locations...
                                </Text>
                            </View>
                        )}

                        {/* SEARCH SUGGESTIONS */}
                        {suggestions.length > 0 && (
                            <View style={styles.suggestionsBox}>
                                {suggestions.map((item) => (
                                    <TouchableOpacity
                                        key={item.id}
                                        style={styles.suggestionRow}
                                        onPress={() =>
                                            handleSelectSuggestion(item)
                                        }
                                    >
                                        <Ionicons
                                            name="location-outline"
                                            size={20}
                                            color="#76ABAE"
                                        />

                                        <Text
                                            style={styles.suggestionText}
                                            numberOfLines={2}
                                        >
                                            {item.display_name}
                                        </Text>
                                    </TouchableOpacity>
                                ))}
                            </View>
                        )}

                        {/* ROUTE STATUS */}
                        {pickup && destination && (
                            <View style={styles.routeStatus}>
                                {routeLoading ? (
                                    <ActivityIndicator
                                        size="small"
                                        color="#2878E5"
                                    />
                                ) : (
                                    <Ionicons
                                        name={
                                            routeCoordinates.length > 0
                                                ? "checkmark-circle"
                                                : "alert-circle-outline"
                                        }
                                        size={18}
                                        color={
                                            routeCoordinates.length > 0
                                                ? "#0F9D58"
                                                : "#E58A23"
                                        }
                                    />
                                )}

                                <Text style={styles.routeStatusText}>
                                    {routeLoading
                                        ? "Calculating road route..."
                                        : routeCoordinates.length > 0
                                            ? "Road route ready"
                                            : "Road route unavailable"}
                                </Text>
                            </View>
                        )}

                        {/* CONFIRM BUTTON */}
                        <TouchableOpacity
                            style={styles.doneBtn}
                            activeOpacity={0.85}
                            onPress={handleConfirm}
                        >
                            <Text style={styles.doneBtnText}>
                                Confirm Route
                            </Text>

                            <Ionicons
                                name="arrow-forward"
                                size={19}
                                color="#FFFFFF"
                            />
                        </TouchableOpacity>

                        <Text style={styles.dragHint}>
                            You can also drag map markers to adjust
                            your pickup and destination.
                        </Text>
                    </View>

                    {/* MAP SECTION */}
                    <View
                        style={[
                            styles.mapSection,
                            isDesktop && styles.mapSectionDesktop,
                        ]}
                    >
                        <View style={styles.mapHeader}>
                            <View>
                                <Text style={styles.mapTitle}>
                                    Select on Map
                                </Text>

                                <Text style={styles.mapSubtitle}>
                                    Drag markers to change locations
                                </Text>
                            </View>

                            <Ionicons
                                name="map-outline"
                                size={23}
                                color="#76ABAE"
                            />
                        </View>

                        <View
                            style={[
                                styles.mapContainer,
                                !isDesktop && {
                                    flex: 0,
                                    height: mobileMapHeight,
                                    minHeight: mobileMapHeight,
                                },
                            ]}
                        >
                            <MapComponent
                                location={pickup}
                                destination={destination}
                                liveLocation={liveLocation}
                                coordinates={routeCoordinates}
                                onPickupChange={handlePickupChange}
                                onDestinationChange={handleDestinationChange}
                            />

                            {routeLoading && (
                                <View style={styles.mapLoading}>
                                    <ActivityIndicator
                                        size="small"
                                        color="#2878E5"
                                    />
                                    <Text style={styles.mapLoadingText}>
                                        Finding road route
                                    </Text>
                                </View>
                            )}
                        </View>

                        {/* MAP LEGEND */}
                        <View style={styles.legend}>
                            <View style={styles.legendItem}>
                                <View
                                    style={[
                                        styles.dot,
                                        { backgroundColor: "#0F9D58" },
                                    ]}
                                />
                                <Text style={styles.legendText}>
                                    Pickup
                                </Text>
                            </View>

                            <View style={styles.legendItem}>
                                <View
                                    style={[
                                        styles.dot,
                                        { backgroundColor: "#FF5722" },
                                    ]}
                                />
                                <Text style={styles.legendText}>
                                    Destination
                                </Text>
                            </View>

                            <View style={styles.legendItem}>
                                <View
                                    style={[
                                        styles.dot,
                                        { backgroundColor: "#2878E5" },
                                    ]}
                                />
                                <Text style={styles.legendText}>
                                    Live GPS
                                </Text>
                            </View>
                        </View>
                    </View>
                </View>
            </ScrollView>
        </View>
    );
}

const styles = StyleSheet.create({
    screen: {
        flex: 1,
        backgroundColor: "#EFE8DD",
    },

    scroll: {
        flex: 1,
    },

    scrollContent: {
        flexGrow: 1,
        padding: 14,
        paddingBottom: 25,
    },

    desktopContent: {
        justifyContent: "center",
        padding: 28,
    },

    mainContainer: {
        flex: 1,
        gap: 16,
    },

    mainContainerDesktop: {
        flexDirection: "row",
        alignItems: "stretch",
        maxWidth: 1250,
        width: "100%",
        alignSelf: "center",
    },

    card: {
        backgroundColor: "#FFFFFF",
        borderRadius: 18,
        padding: 18,
        gap: 10,
    },

    cardDesktop: {
        width: 370,
        flexShrink: 0,
    },

    header: {
        flexDirection: "row",
        alignItems: "center",
        gap: 12,
        marginBottom: 8,
    },

    backBtn: {
        height: 42,
        width: 42,
        borderRadius: 12,
        backgroundColor: "#F2F4F5",
        alignItems: "center",
        justifyContent: "center",
    },

    title: {
        fontSize: 21,
        fontWeight: "700",
        color: "#303841",
    },

    subtitle: {
        color: "#89939B",
        fontSize: 12,
        marginTop: 3,
    },

    currentLocationBtn: {
        flexDirection: "row",
        alignItems: "center",
        gap: 12,
        padding: 13,
        borderRadius: 12,
        backgroundColor: "#F0F8F3",
        marginBottom: 8,
    },

    currentLocationTitle: {
        fontSize: 14,
        fontWeight: "600",
        color: "#303841",
    },

    currentLocationSubtitle: {
        fontSize: 11,
        color: "#78848B",
        marginTop: 3,
    },

    label: {
        fontSize: 11,
        fontWeight: "700",
        letterSpacing: 0.8,
        color: "#68747C",
        marginTop: 5,
    },

    inputBox: {
        flexDirection: "row",
        alignItems: "center",
        gap: 10,
        borderWidth: 1,
        borderColor: "#E1E5E8",
        borderRadius: 11,
        paddingHorizontal: 12,
        minHeight: 48,
        backgroundColor: "#FFFFFF",
    },

    inputFocused: {
        borderColor: "#76ABAE",
        borderWidth: 1.5,
    },

    input: {
        flex: 1,
        height: 46,
        color: "#303841",
        fontSize: 13,
        outlineStyle: "none",
    },

    loadingRow: {
        flexDirection: "row",
        alignItems: "center",
        gap: 9,
        padding: 8,
    },

    loadingText: {
        fontSize: 12,
        color: "#78848B",
    },

    suggestionsBox: {
        borderWidth: 1,
        borderColor: "#E5E9EC",
        borderRadius: 11,
        overflow: "hidden",
        backgroundColor: "#FFFFFF",
    },

    suggestionRow: {
        flexDirection: "row",
        alignItems: "center",
        gap: 10,
        padding: 12,
        borderBottomWidth: 1,
        borderBottomColor: "#F0F1F2",
    },

    suggestionText: {
        flex: 1,
        fontSize: 12,
        color: "#303841",
        lineHeight: 18,
    },

    routeStatus: {
        flexDirection: "row",
        alignItems: "center",
        gap: 8,
        paddingVertical: 5,
    },

    routeStatusText: {
        fontSize: 12,
        color: "#68747C",
    },

    doneBtn: {
        backgroundColor: "#303841",
        minHeight: 49,
        borderRadius: 12,
        flexDirection: "row",
        alignItems: "center",
        justifyContent: "center",
        gap: 12,
        marginTop: 10,
    },

    doneBtnText: {
        color: "#FFFFFF",
        fontSize: 14,
        fontWeight: "700",
    },

    dragHint: {
        textAlign: "center",
        fontSize: 11,
        color: "#89939B",
        lineHeight: 17,
        marginTop: 3,
    },

    mapSection: {
        flex: 1,
        minHeight: 390,
        backgroundColor: "#FFFFFF",
        borderRadius: 18,
        padding: 12,
        overflow: "hidden",
    },

    mapSectionDesktop: {
        minHeight: 570,
    },

    mapHeader: {
        flexDirection: "row",
        justifyContent: "space-between",
        alignItems: "center",
        paddingHorizontal: 5,
        paddingVertical: 7,
    },

    mapTitle: {
        fontSize: 16,
        fontWeight: "700",
        color: "#303841",
    },

    mapSubtitle: {
        fontSize: 11,
        color: "#89939B",
        marginTop: 3,
    },

    mapContainer: {
        flex: 1,
        minHeight: 330,
        borderRadius: 13,
        overflow: "hidden",
        marginTop: 8,
    },

    mapLoading: {
        position: "absolute",
        top: 12,
        alignSelf: "center",
        backgroundColor: "#FFFFFF",
        paddingHorizontal: 13,
        paddingVertical: 9,
        borderRadius: 20,
        flexDirection: "row",
        alignItems: "center",
        gap: 8,
        elevation: 3,
    },

    mapLoadingText: {
        fontSize: 11,
        color: "#303841",
    },

    legend: {
        flexDirection: "row",
        alignItems: "center",
        justifyContent: "space-around",
        paddingVertical: 12,
    },

    legendItem: {
        flexDirection: "row",
        alignItems: "center",
        gap: 6,
    },

    dot: {
        height: 9,
        width: 9,
        borderRadius: 10,
    },

    legendText: {
        fontSize: 11,
        color: "#68747C",
    },
});
