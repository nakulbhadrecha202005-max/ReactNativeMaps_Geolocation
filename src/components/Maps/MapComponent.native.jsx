
import { useEffect, useRef } from "react";
import { StyleSheet } from "react-native";
import MapView, { Marker, Polyline } from "react-native-maps";

export default function MapComponent({ location, coordinates = [] }) {
    const mapRef = useRef(null);

    useEffect(() => {
        if (!location || !mapRef.current) return;

        mapRef.current.animateToRegion(
            {
                latitude: location.latitude,
                longitude: location.longitude,
                latitudeDelta: 0.01,
                longitudeDelta: 0.01,
            },
            500
        );
    }, [location]);

    if (!location) return null;

    const coordinate = {
        latitude: location.latitude,
        longitude: location.longitude,
    };

    return (
        <MapView
            ref={mapRef}
            style={styles.map}
            initialRegion={{
                ...coordinate,
                latitudeDelta: 0.01,
                longitudeDelta: 0.01,
            }}
        >
            <Polyline
                coordinates={coordinates}
                strokeColor="red"
                strokeWidth={5}
            />

            <Marker
                coordinate={coordinate}
                title="Your Live Location"
                pinColor="red"
            />
        </MapView>
    );
}

const styles = StyleSheet.create({
    map: {
        flex: 1,
        width: "100%",
    },
});
