import {
    ActivityIndicator,
    StyleSheet,
    Text,
    View,
} from "react-native";

import MapComponent from "../../../../components/Maps/MapComponent";
import useCurrentLocation from "../../Hooks/useCurrentLocation";
import useLocationHistory from "../../Hooks/useLocationHistory";

export default function RouteTrackingScreen() {
    const {
        location,
        loading,
        error,
    } = useCurrentLocation();

    const {
        coordinates,
        historyLoading,
        historyError,
    } = useLocationHistory(location);

    if (loading || historyLoading) {
        return (
            <View style={styles.center}>
                <ActivityIndicator size="large" />
                <Text>
                    {loading
                        ? "Getting your location..."
                        : "Loading saved location history..."}
                </Text>
            </View>
        );
    }

    if (error) {
        return (
            <View style={styles.center}>
                <Text>{error}</Text>
            </View>
        );
    }

    if (historyError) {
        return (
            <View style={styles.center}>
                <Text>
                    Unable to load location history: {historyError}
                </Text>
            </View>
        );
    }

    return (
        <View style={styles.container}>
            <MapComponent
                location={location}
                coordinates={coordinates}
            />
        </View>
    );
}

const styles = StyleSheet.create({
    container: {
        flex: 1,
    },
    center: {
        flex: 1,
        justifyContent: "center",
        alignItems: "center",
        gap: 10,
        padding: 20,
    },
});