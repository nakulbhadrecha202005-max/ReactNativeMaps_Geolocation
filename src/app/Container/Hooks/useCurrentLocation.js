import * as Location from "expo-location";
import { useEffect, useState } from "react";
import { Platform } from "react-native";
import { showError } from "../Helper/Helper";

export default function useCurrentLocation() {
    const [locationn, setLocation] = useState(null);
    const [loadingg, setLoading] = useState(true);
    const [errorr, setError] = useState(null);

    useEffect(() => {
        let subscription = null;
        let webWatchId = null;
        let active = true;

        const startLocation = async () => {
            // EXPO WEB: Use browser geolocation directly (SSR-safe)
            if (Platform.OS === "web") {
                if (
                    typeof window === "undefined" ||
                    typeof navigator === "undefined" ||
                    !navigator.geolocation
                ) {
                    if (active) {
                        setError("Geolocation is not available in this browser.");
                        setLoading(false);
                    }
                    return;
                }

                const onSuccess = (position) => {
                    if (!active) return;
                    setLocation({
                        latitude: position.coords.latitude,
                        longitude: position.coords.longitude,
                        speed: position.coords.speed ?? 0,
                        heading: position.coords.heading ?? null,
                        accuracy: position.coords.accuracy ?? null,
                    });
                    setError(null);
                    setLoading(false);
                };

                const startWebWatch = (highAccuracy) => {
                    if (!active) return;
                    if (webWatchId !== null) {
                        navigator.geolocation.clearWatch(webWatchId);
                    }
                    webWatchId = navigator.geolocation.watchPosition(
                        onSuccess,
                        (err) => {
                            if (!active) return;
                            // Fallback for laptops/PCs without GPS hardware
                            if (highAccuracy && err.code !== 1) {
                                startWebWatch(false);
                                return;
                            }
                            setError(err.message || "Unable to get location");
                            setLoading(false);
                            if (err.code === 1) {
                                showError("Location permission denied");
                            }
                        },
                        {
                            enableHighAccuracy: highAccuracy,
                            maximumAge: highAccuracy ? 5000 : 15000,
                            timeout: 15000,
                        }
                    );
                };

                startWebWatch(true);
                return;
            }

            // EXPO ANDROID / iOS: Use expo-location
            try {
                const permission =
                    await Location.requestForegroundPermissionsAsync();

                if (permission.status !== "granted") {
                    if (active) {
                        setError("Location permission denied");
                        setLoading(false);
                    }
                    showError("Location permission denied");
                    return;
                }

                try {
                    const current = await Location.getCurrentPositionAsync({
                        accuracy: Location.Accuracy.High,
                    });

                    if (!active) return;

                    setLocation({
                        latitude: current.coords.latitude,
                        longitude: current.coords.longitude,
                        speed: current.coords.speed ?? 0,
                        heading: current.coords.heading ?? null,
                        accuracy: current.coords.accuracy ?? null,
                    });
                    setLoading(false);
                } catch {
                    // Let watchPositionAsync keep trying if the initial fix times out
                }

                subscription = await Location.watchPositionAsync(
                    {
                        accuracy: Location.Accuracy.High,
                        timeInterval: 3000,
                        distanceInterval: 5,
                    },
                    (position) => {
                        if (!active) return;

                        setLocation({
                            latitude: position.coords.latitude,
                            longitude: position.coords.longitude,
                            speed: position.coords.speed ?? 0,
                            heading: position.coords.heading ?? null,
                            accuracy: position.coords.accuracy ?? null,
                        });
                        setError(null);
                        setLoading(false);
                    },
                    (reason) => {
                        if (active) {
                            setError(String(reason || "Unable to get location"));
                            setLoading(false);
                        }
                    }
                );

                if (!active) {
                    subscription?.remove?.();
                }
            } catch (err) {
                if (active) {
                    setError(err?.message || "Unable to get location");
                    setLoading(false);
                }
            }
        };

        startLocation();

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
    }, []);

    return { locationn, loadingg, errorr };
}