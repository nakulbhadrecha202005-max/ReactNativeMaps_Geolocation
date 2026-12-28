import * as Location from "expo-location";
import { useEffect, useState } from "react";

export default function useCurrentLocation() {
    const [location, setLocation] = useState(null);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState(null);

    useEffect(() => {
        let subscription;

        const startTracking = async () => {
            try {
                const { status } =
                    await Location.requestForegroundPermissionsAsync();

                if (status !== "granted") {
                    setError("Location permission denied");
                    setLoading(false);
                    return;
                }

                const currentLocation =
                    await Location.getCurrentPositionAsync({
                        accuracy: Location.Accuracy.High,
                    });

                if (currentLocation.coords.accuracy <= 20) {
                    setLocation({
                        latitude: currentLocation.coords.latitude,
                        longitude: currentLocation.coords.longitude,
                        accuracy: currentLocation.coords.accuracy,
                    });
                }

                setLoading(false);

                subscription = await Location.watchPositionAsync(
                    {
                        accuracy: Location.Accuracy.High,
                        timeInterval: 5000,
                        distanceInterval: 5,
                    },
                    (newLocation) => {
                        if (newLocation.coords.accuracy == null || newLocation.coords.accuracy > 20) {
                            return;
                        }
                    }
                );
            } catch (err) {
                setError(err.message || "Unable to get location");
                setLoading(false);
            }
        };

        startTracking();

        return () => {
            subscription?.remove();
        };
    }, []);

    return { location, loading, error };
}