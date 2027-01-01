
import React, { useEffect, useRef, useState } from "react";

import {
    ActivityIndicator,
    Alert,
    Platform,
    StyleSheet,
    Text,
    View,
} from "react-native";

import * as Notifications from "expo-notifications";

import MapComponent from "../../../../components/Maps/MapComponent";
import LocationHistoryHeader from "../../../../components/Maps/LocationHistoryHeader";

import useCurrentLocation from "../../Hooks/useCurrentLocation";
import useLocationHistory, {
    getDateKey,
} from "../../Hooks/useLocationHistory";

// Calculate distance between two GPS locations in metres
const getDistance = (start, end) => {
    const R = 6371000;
    const toRad = (value) => (value * Math.PI) / 180;

    const dLat = toRad(end.latitude - start.latitude);
    const dLon = toRad(end.longitude - start.longitude);

    const a =
        Math.sin(dLat / 2) ** 2 +
        Math.cos(toRad(start.latitude)) *
        Math.cos(toRad(end.latitude)) *
        Math.sin(dLon / 2) ** 2;

    return R * 2 * Math.atan2(
        Math.sqrt(a),
        Math.sqrt(1 - a)
    );
};

export default function RouteTrackingScreen() {
    const [selectedDate, setSelectedDate] = useState(
        getDateKey()
    );

    const {
        location,
        loading,
        error,
    } = useCurrentLocation();

    const {
        coordinates,
        historyLoading,
        historyError,
        isToday,
    } = useLocationHistory(location, selectedDate);

    const lastNotificationLocation = useRef(null);

    // Request notification permission
    useEffect(() => {
        const setupNotifications = async () => {
            if (Platform.OS === "web") return;

            const { status } =
                await Notifications.requestPermissionsAsync();

            if (status !== "granted") {
                Alert.alert("Notification permission not granted");
            }
        };

        setupNotifications();
    }, []);

    // Check movement whenever GPS location changes
    useEffect(() => {
        if (!location || !location.coords) return;

        if (selectedDate !== getDateKey()) return;

        checkMovementNotification(location);
    }, [location, selectedDate]);

    // Show notification after approximately 2 metres
    const checkMovementNotification = async (newLocation) => {
        const currentLocation = {
            latitude: newLocation.coords.latitude,
            longitude: newLocation.coords.longitude,
        };

        // Ignore inaccurate GPS readings
        if (
            newLocation.coords.accuracy != null &&
            newLocation.coords.accuracy > 20
        ) {
            return;
        }

        // Set initial location
        if (!lastNotificationLocation.current) {
            lastNotificationLocation.current = currentLocation;
            return;
        }

        const distance = getDistance(
            lastNotificationLocation.current,
            currentLocation
        );

        if (distance >= 2) {
            lastNotificationLocation.current = currentLocation;

            if (Platform.OS !== "web") {
                try {
                    await Notifications.scheduleNotificationAsync({
                        content: {
                            title: "Movement detected",
                            body: "You have moved approximately 2 metres.",
                        },
                        trigger: null,
                    });
                } catch (error) {
                    console.log(
                        "Notification error:",
                        error
                    );
                }
            }
        }
    };

    // Change selected history date
    const changeDay = (days) => {
        const date = new Date(`${selectedDate}T12:00:00`);

        date.setDate(date.getDate() + days);

        const nextDate = getDateKey(date);

        if (nextDate <= getDateKey()) {
            setSelectedDate(nextDate);
        }
    };

    if (loading) {
        return (
            <View style={styles.center}>
                <ActivityIndicator
                    size="large"
                    color="#76ABAE"
                />
                <Text>Getting your location...</Text>
            </View>
        );
    }

    if (error) {
        return (
            <View style={styles.center}>
                <Text style={styles.error}>{error}</Text>
            </View>
        );
    }

    return (
        <View style={styles.container}>
            <MapComponent
                location={isToday ? location : null}
                coordinates={coordinates}
            />

            <View style={styles.historyOverlay}>
                <LocationHistoryHeader
                    dateKey={selectedDate}
                    totalPoints={coordinates.length}
                    isToday={selectedDate === getDateKey()}
                    onPrevious={() => changeDay(-1)}
                    onNext={() => setSelectedDate(getDateKey())}
                    onDateChange={setSelectedDate}
                />

                {historyLoading && (
                    <View style={styles.loadingCard}>
                        <ActivityIndicator color="#76ABAE" />
                        <Text style={styles.loadingText}>
                            Loading location history...
                        </Text>
                    </View>
                )}

                {historyError && (
                    <View style={styles.loadingCard}>
                        <Text style={styles.error}>
                            {historyError}
                        </Text>
                    </View>
                )}

                {!historyLoading &&
                    !historyError &&
                    coordinates.length === 0 && (
                        <View style={styles.emptyCard}>
                            <Text style={styles.emptyTitle}>
                                No location history
                            </Text>

                            <Text style={styles.emptyText}>
                                No saved locations for this day.
                            </Text>
                        </View>
                    )}
            </View>
        </View>
    );
}

const styles = StyleSheet.create({
    container: {
        flex: 1,
        backgroundColor: "#EFE8DD",
    },

    historyOverlay: {
        position: "absolute",
        top: 10,
        left: 0,
        right: 0,
    },

    center: {
        flex: 1,
        justifyContent: "center",
        alignItems: "center",
        padding: 20,
        gap: 10,
    },

    loadingCard: {
        marginHorizontal: 12,
        padding: 15,
        backgroundColor: "#FFFFFF",
        borderRadius: 14,
        flexDirection: "row",
        alignItems: "center",
        gap: 10,
        elevation: 3,
    },

    loadingText: {
        color: "#303841",
        fontSize: 13,
    },

    emptyCard: {
        marginHorizontal: 12,
        backgroundColor: "#FFFFFF",
        padding: 16,
        borderRadius: 14,
        elevation: 3,
    },

    emptyTitle: {
        fontSize: 15,
        fontWeight: "700",
        color: "#303841",
    },

    emptyText: {
        fontSize: 12,
        color: "#777777",
        marginTop: 5,
    },

    error: {
        color: "#D32F2F",
        fontSize: 13,
    },
});
