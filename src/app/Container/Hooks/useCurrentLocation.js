
import * as Location from "expo-location";
import { useEffect, useState } from "react";
import { Platform } from "react-native";
import { useNotifications } from "../../../hooks/Notification/useNotifications";
export default function useCurrentLocation() {
    const { showTrackingNotification } = useNotifications();
    const [location, setLocation] = useState(null);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState(null);

    useEffect(() => {
        let subscription = null;
        let watchId = null;
        let active = true;

        const updateLocation = (coords) => {
            if (!active) return;

            if (
                !Number.isFinite(coords?.latitude) ||
                !Number.isFinite(coords?.longitude)
            ) {
                return;
            }

            if (
                Platform.OS !== "web" &&
                (coords.accuracy == null || coords.accuracy > 50)
            ) {
                return;
            }

            setLocation({
                latitude: coords.latitude,
                longitude: coords.longitude,
                accuracy: coords.accuracy,
            });

            setLoading(false);
            setError(null);
            showTrackingNotification();
        };

        const startTracking = async () => {
            try {
                // WEB GPS
                if (Platform.OS === "web") {
                    if (!navigator.geolocation) {
                        throw new Error(
                            "Browser location is not supported."
                        );
                    }

                    watchId = navigator.geolocation.watchPosition(
                        (position) => {
                            updateLocation(position.coords);
                        },
                        (err) => {
                            if (!active) return;

                            setError(err.message);
                            setLoading(false);
                        },
                        {
                            enableHighAccuracy: true,
                            maximumAge: 0,
                            timeout: 20000,
                        }
                    );

                    return;
                }

                // ANDROID / IOS GPS
                const { status } =
                    await Location.requestForegroundPermissionsAsync();

                if (status !== "granted") {
                    throw new Error("Location permission denied");
                }

                const currentLocation =
                    await Location.getCurrentPositionAsync({
                        accuracy: Location.Accuracy.High,
                    });

                updateLocation(currentLocation.coords);

                subscription = await Location.watchPositionAsync(
                    {
                        accuracy: Location.Accuracy.High,
                        timeInterval: 5000,
                        distanceInterval: 5,
                    },
                    (newLocation) => {
                        updateLocation(newLocation.coords);
                    }
                );
            } catch (err) {
                if (!active) return;

                setError(err.message || "Unable to get location");
                setLoading(false);
            }
        };

        startTracking();

        return () => {
            active = false;

            subscription?.remove();

            if (
                watchId !== null &&
                Platform.OS === "web"
            ) {
                navigator.geolocation.clearWatch(watchId);
            }
        };
    }, []);

    return {
        location,
        loading,
        error,
    };
}
