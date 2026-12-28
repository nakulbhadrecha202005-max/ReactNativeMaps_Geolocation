import { Ionicons } from "@expo/vector-icons";
import { useRouter } from "expo-router";
import { useEffect, useState } from "react";
import {
    ActivityIndicator,
    Alert,
    FlatList,
    Platform,
    StyleSheet,
    Text,
    TextInput,
    TouchableOpacity,
    useWindowDimensions,
    View,
} from "react-native";
import { showError } from "../../Helper/Helper";

const Destination = () => {
    const router = useRouter();
    const { width } = useWindowDimensions();
    const isDesktop = width >= 768;

    const [pickupText, setPickupText] = useState("");
    const [dropText, setDropText] = useState("");
    const [pickup, setPickup] = useState(null);
    const [destination, setDestination] = useState(null);

    const [activeField, setActiveField] = useState(null); // "pickup" | "drop"
    const [suggestions, setSuggestions] = useState([]);
    const [searching, setSearching] = useState(false);

    const LOCATIONIQ_KEY = "pk.5de0716196e310e3da5fb75cdf4a78d3";

    useEffect(() => {
        const query = activeField === "pickup" ? pickupText : dropText;

        if (!activeField || query.trim().length < 2) {
            setSuggestions([]);
            setSearching(false);
            return;
        }

        const controller = new AbortController();

        // Fires 400ms after you stop typing
        const timer = setTimeout(async () => {
            try {
                setSearching(true);

                const url = `https://api.locationiq.com/v1/autocomplete?key=${LOCATIONIQ_KEY}&q=${encodeURIComponent(
                    query.trim()
                )}&limit=6&dedupe=1`;

                const res = await fetch(url, { signal: controller.signal });
                const data = await res.json();

                if (Array.isArray(data) && data.length > 0) {
                    const formatted = data.map((item, index) => ({
                        id: `${item.place_id || index}-${index}`,
                        display_name: item.display_name,
                        short_name:
                            item.display_place ||
                            item.display_name.split(",").slice(0, 2).join(","),
                        lat: parseFloat(item.lat),
                        lon: parseFloat(item.lon),
                    }));
                    setSuggestions(formatted);
                } else {
                    setSuggestions([]);
                }
            } catch (err) {
                if (err.name !== "AbortError") {
                    console.log("LocationIQ search error:", err);
                    setSuggestions([]);
                }
            } finally {
                setSearching(false);
            }
        }, 400);

        return () => {
            clearTimeout(timer);
            controller.abort();
        };
    }, [pickupText, dropText, activeField]);

    // 2. Update handleSelectSuggestion to match the new unified format
    const handleSelectSuggestion = (item) => {
        const selected = {
            latitude: item.lat,
            longitude: item.lon,
            address: item.short_name,
        };

        if (activeField === "pickup") {
            setPickup(selected);
            setPickupText(item.short_name);
        } else {
            setDestination(selected);
            setDropText(item.short_name);
        }

        setSuggestions([]);
        setActiveField(null);
    };


    //form validation
    const checkValid = () => {
        if (!pickup || pickup.latitude == null || pickup.longitude == null) {
            showError("Please select your pickup location from the suggestions.");
            return false;
        }

        if (
            !destination ||
            destination.latitude == null ||
            destination.longitude == null
        ) {
            showError(
                "Please select your destination location from the suggestions."
            );
            return false;
        }

        return true;
    };
    const handleConfirm = () => {
        // if (!pickup || !destination) {
        //     Alert.alert(
        //         "Select Locations",
        //         "Please pick both a pickup and destination from the suggestions."
        //     );
        //     return;
        // }
        if (!checkValid()) return;

        const routeParams = {
            pickupLat: pickup.latitude,
            pickupLng: pickup.longitude,
            pickupName: pickup.address,
            dropLat: destination.latitude,
            dropLng: destination.longitude,
            dropName: destination.address,
        };

        router.push({
            pathname: "/Container/Mobile/Screens/RouteTrackingScreen",
            params: routeParams,
        });

        // Show all passed info in Alert (Mobile + Web fallback)
        const infoText =
            `Pickup: ${routeParams.pickupName}\n` +
            `Pickup Coords: ${routeParams.pickupLat}, ${routeParams.pickupLng}\n\n` +
            `Destination: ${routeParams.dropName}\n` +
            `Drop Coords: ${routeParams.dropLat}, ${routeParams.dropLng}`;

        if (Platform.OS === "web") {
            window.alert(infoText);
        } else {
            Alert.alert("Route Selected", infoText);
        }
    };

    return (
        <View style={styles.screen}>
            <View style={[styles.card, isDesktop && styles.cardDesktop]}>
                {/* Header */}
                <View style={styles.header}>
                    <TouchableOpacity
                        style={styles.backBtn}
                        onPress={() => router.back()}
                        activeOpacity={0.75}
                    >
                        <Ionicons
                            name="arrow-back"
                            size={20}
                            color="#303841"
                        />
                    </TouchableOpacity>
                    <View>
                        <Text style={styles.title}>Choose Location</Text>
                        <Text style={styles.subtitle}>
                            Free search · No API key required
                        </Text>
                    </View>
                </View>

                {/* Pickup Input */}
                <Text style={styles.label}>PICKUP LOCATION</Text>
                <View
                    style={[
                        styles.inputBox,
                        activeField === "pickup" && styles.inputFocused,
                    ]}
                >
                    <Ionicons
                        name="radio-button-on"
                        size={16}
                        color="#0F9D58"
                    />
                    <TextInput
                        style={styles.input}
                        placeholder="e.g. Porbandar"
                        placeholderTextColor="#9CA3AF"
                        value={pickupText}
                        onFocus={() => setActiveField("pickup")}
                        onChangeText={(txt) => {
                            setPickupText(txt);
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
                                size={18}
                                color="#9CA3AF"
                            />
                        </TouchableOpacity>
                    )}
                </View>

                {/* Destination Input */}
                <Text style={styles.label}>DESTINATION</Text>
                <View
                    style={[
                        styles.inputBox,
                        activeField === "drop" && styles.inputFocused,
                    ]}
                >
                    <Ionicons name="location" size={16} color="#FF5722" />
                    <TextInput
                        style={styles.input}
                        placeholder="e.g. Ranavav"
                        placeholderTextColor="#9CA3AF"
                        value={dropText}
                        onFocus={() => setActiveField("drop")}
                        onChangeText={(txt) => {
                            setDropText(txt);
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
                                size={18}
                                color="#9CA3AF"
                            />
                        </TouchableOpacity>
                    )}
                </View>

                {/* Live Suggestions List */}
                {searching && (
                    <View style={styles.loadingRow}>
                        <ActivityIndicator size="small" color="#76ABAE" />
                        <Text style={styles.loadingText}>
                            Searching places...
                        </Text>
                    </View>
                )}

                {suggestions.length > 0 && (
                    <View style={styles.suggestionsBox}>
                        <FlatList
                            data={suggestions}
                            keyExtractor={(item) => item.id}
                            keyboardShouldPersistTaps="handled"
                            renderItem={({ item }) => (
                                <TouchableOpacity
                                    style={styles.suggestionRow}
                                    onPress={() => handleSelectSuggestion(item)}
                                >
                                    <Ionicons
                                        name="location-outline"
                                        size={18}
                                        color="#76ABAE"
                                    />
                                    <Text
                                        style={styles.suggestionText}
                                        numberOfLines={2}
                                    >
                                        {item.display_name}
                                    </Text>
                                </TouchableOpacity>
                            )}
                        />
                    </View>
                )}

                {/* Confirm Button */}
                <TouchableOpacity
                    // style={[
                    //     styles.doneBtn,
                    //     (!pickup || !destination) && styles.doneBtnDisabled,
                    // ]}
                    style={styles.doneBtn}
                    activeOpacity={0.85}
                    onPress={handleConfirm}
                >
                    <Text style={styles.doneBtnText}>Confirm Route</Text>
                    <Ionicons
                        name="arrow-forward"
                        size={18}
                        color="#FFFFFF"
                    />
                </TouchableOpacity>
            </View>
        </View>
    );
};

const styles = StyleSheet.create({
    screen: {
        flex: 1,
        backgroundColor: "#EFE8DD",
        padding: 16,
        alignItems: "center",
    },
    card: {
        width: "100%",
        backgroundColor: "#FFFFFF",
        borderRadius: 20,
        borderWidth: 1,
        borderColor: "#DDD4C6",
        padding: 20,
    },
    cardDesktop: {
        maxWidth: 540,
        marginTop: 24,
        padding: 28,
    },
    header: {
        flexDirection: "row",
        alignItems: "center",
        gap: 12,
        marginBottom: 18,
    },
    backBtn: {
        width: 38,
        height: 38,
        borderRadius: 10,
        backgroundColor: "#F8F5F0",
        borderWidth: 1,
        borderColor: "#DDD4C6",
        justifyContent: "center",
        alignItems: "center",
    },
    title: {
        fontSize: 20,
        fontWeight: "800",
        color: "#303841",
    },
    subtitle: {
        fontSize: 12,
        color: "#6B7280",
        marginTop: 2,
    },
    label: {
        fontSize: 11,
        fontWeight: "800",
        color: "#6B7280",
        letterSpacing: 1,
        marginBottom: 6,
        marginTop: 12,
    },
    inputBox: {
        height: 48,
        flexDirection: "row",
        alignItems: "center",
        backgroundColor: "#F8F5F0",
        borderRadius: 12,
        borderWidth: 1.5,
        borderColor: "#DDD4C6",
        paddingHorizontal: 12,
        gap: 10,
    },
    inputFocused: {
        borderColor: "#76ABAE",
        backgroundColor: "#FFFFFF",
    },
    input: {
        flex: 1,
        fontSize: 14,
        color: "#303841",
        ...(Platform.OS === "web" ? { outlineStyle: "none" } : {}),
    },
    loadingRow: {
        flexDirection: "row",
        alignItems: "center",
        gap: 8,
        marginTop: 12,
    },
    loadingText: {
        fontSize: 12,
        color: "#6B7280",
        fontWeight: "600",
    },
    suggestionsBox: {
        marginTop: 10,
        backgroundColor: "#FFFFFF",
        borderRadius: 12,
        borderWidth: 1,
        borderColor: "#DDD4C6",
        maxHeight: 220,
        overflow: "hidden",
    },
    suggestionRow: {
        flexDirection: "row",
        alignItems: "center",
        gap: 10,
        paddingVertical: 12,
        paddingHorizontal: 12,
        borderBottomWidth: 1,
        borderBottomColor: "#F3F4F6",
    },
    suggestionText: {
        flex: 1,
        fontSize: 13,
        color: "#303841",
    },
    doneBtn: {
        flexDirection: "row",
        alignItems: "center",
        justifyContent: "center",
        gap: 8,
        backgroundColor: "#FF5722",
        height: 50,
        borderRadius: 12,
        marginTop: 20,
    },
    doneBtnDisabled: {
        opacity: 0.55,
    },
    doneBtnText: {
        color: "#FFFFFF",
        fontSize: 15,
        fontWeight: "800",
    },
});

export default Destination;