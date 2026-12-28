import L from "leaflet";
import markerShadow from "leaflet/dist/images/marker-shadow.png";
import "leaflet/dist/leaflet.css";
import { useEffect, useRef } from "react";
import { View } from "react-native";

export default function MapComponent({ location, coordinates = [] }) {
    const mapRef = useRef(null);
    const mapInstance = useRef(null);
    const markerRef = useRef(null);
    const polylineRef = useRef(null);

    const redIcon = L.icon({
        iconUrl:
            "https://raw.githubusercontent.com/pointhi/leaflet-color-markers/master/img/marker-icon-red.png",
        shadowUrl: markerShadow,
        iconSize: [25, 41],
        iconAnchor: [12, 41],
        popupAnchor: [1, -34],
    });

    // Initialize map
    useEffect(() => {
        if (!mapRef.current || mapInstance.current) return;

        const defaultLocation = [21.6417, 69.6293];

        mapInstance.current = L.map(mapRef.current).setView(
            defaultLocation,
            15
        );

        L.tileLayer(
            "https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png",
            {
                attribution: "&copy; OpenStreetMap contributors",
            }
        ).addTo(mapInstance.current);

        return () => {
            mapInstance.current?.remove();

            mapInstance.current = null;
            markerRef.current = null;
            polylineRef.current = null;
        };
    }, []);

    // Update current location marker
    useEffect(() => {
        if (!location || !mapInstance.current) return;

        const currentCoordinates = [
            location.latitude,
            location.longitude,
        ];

        if (!markerRef.current) {
            markerRef.current = L.marker(currentCoordinates, {
                icon: redIcon,
            }).addTo(mapInstance.current);

            markerRef.current.bindPopup("Your Live Location");
        } else {
            markerRef.current.setLatLng(currentCoordinates);
        }

        mapInstance.current.setView(currentCoordinates, 16);
    }, [location]);

    // Draw saved and newly added daily history
    useEffect(() => {
        if (!mapInstance.current) return;

        const routeCoordinates = coordinates.map((point) => [
            point.latitude,
            point.longitude,
        ]);

        if (polylineRef.current) {
            mapInstance.current.removeLayer(polylineRef.current);
            polylineRef.current = null;
        }

        if (routeCoordinates.length > 1) {
            polylineRef.current = L.polyline(routeCoordinates, {
                color: "red",
                weight: 4,
                opacity: 0.8,
            }).addTo(mapInstance.current);
        }
    }, [coordinates]);

    return (
        <View style={{ flex: 1 }}>
            <div
                ref={mapRef}
                style={{
                    width: "100%",
                    height: "100%",
                    minHeight: 400,
                }}
            />
        </View>
    );
}