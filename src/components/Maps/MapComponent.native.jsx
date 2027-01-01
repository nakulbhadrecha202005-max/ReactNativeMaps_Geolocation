
import { useEffect, useRef } from "react";
import { StyleSheet } from "react-native";
import MapView, { Marker, Polyline } from "react-native-maps";

export default function MapComponent({
    location,
    destination,
    liveLocation,
    coordinates = [],
    onPickupChange,
    onDestinationChange,
}) {
    const mapRef = useRef(null);

    useEffect(() => {
        if (!mapRef.current) return;

        const points = [
            ...(location ? [location] : []),
            ...(destination ? [destination] : []),
        ];

        if (points.length === 2) {
            mapRef.current.fitToCoordinates(points, {
                edgePadding: {
                    top: 70,
                    right: 50,
                    bottom: 70,
                    left: 50,
                },
                animated: true,
            });
        } else if (points.length === 1) {
            mapRef.current.animateToRegion({
                latitude: points[0].latitude,
                longitude: points[0].longitude,
                latitudeDelta: 0.02,
                longitudeDelta: 0.02,
            });
        }
    }, [location, destination]);

    const initialLocation = location || liveLocation;

    return (
        <MapView
            ref={mapRef}
            style={styles.map}
            initialRegion={{
                latitude: initialLocation?.latitude ?? 20.5937,
                longitude: initialLocation?.longitude ?? 78.9629,
                latitudeDelta: 0.05,
                longitudeDelta: 0.05,
            }}
            showsUserLocation={false}
            showsMyLocationButton={true}
        >
            {/* Actual GPS marker */}
            {liveLocation && (
                <Marker
                    coordinate={{
                        latitude: liveLocation.latitude,
                        longitude: liveLocation.longitude,
                    }}
                    title="Your Live Location"
                    description="Current GPS position"
                    pinColor="#2878E5"
                />
            )}

            {/* Pickup marker */}
            {location && (
                <Marker
                    coordinate={{
                        latitude: location.latitude,
                        longitude: location.longitude,
                    }}
                    title="Pickup Location"
                    pinColor="#0F9D58"
                    draggable
                    onDragEnd={(event) =>
                        onPickupChange?.(
                            event.nativeEvent.coordinate
                        )
                    }
                />
            )}

            {/* Destination marker */}
            {destination && (
                <Marker
                    coordinate={{
                        latitude: destination.latitude,
                        longitude: destination.longitude,
                    }}
                    title="Destination"
                    pinColor="#FF5722"
                    draggable
                    onDragEnd={(event) =>
                        onDestinationChange?.(
                            event.nativeEvent.coordinate
                        )
                    }
                />
            )}

            {/* Preview line between selected locations */}
            {coordinates?.length > 1 && (
                <Polyline
                    coordinates={coordinates}
                    strokeColor="#ff0000ff"
                    strokeWidth={5}
                    lineCap="round"
                    lineJoin="round"
                />
            )}
        </MapView>
    );
}

const styles = StyleSheet.create({
    map: {
        flex: 1,
        width: "100%",
    },
});
