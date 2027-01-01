
import "leaflet/dist/leaflet.css";
import { useEffect, useRef } from "react";
import { View } from "react-native";

export default function MapComponent({
    location,
    destination,
    liveLocation,
    coordinates = [],
    onPickupChange,
    onDestinationChange,
}) {
    const mapRef = useRef(null);
    const mapInstance = useRef(null);
    const markersRef = useRef({
        pickup: null,
        destination: null,
        live: null,
    });
    const polylineRef = useRef(null);
    const leafletRef = useRef(null);

    // Initialize Leaflet map
    useEffect(() => {
        if (typeof window === "undefined") return;
        if (!mapRef.current || mapInstance.current) return;

        const L = require("leaflet");

        leafletRef.current = L;

        const map = L.map(mapRef.current, {
            zoomControl: true,
            attributionControl: true,
        }).setView([20.5937, 78.9629], 5);

        mapInstance.current = map;

        L.tileLayer(
            "https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png",
            {
                attribution: "&copy; OpenStreetMap contributors",
                maxZoom: 19,
            }
        ).addTo(map);

        // Fix map sizing in React Native Web
        setTimeout(() => {
            map.invalidateSize();
        }, 300);

        return () => {
            map.remove();

            mapInstance.current = null;
            leafletRef.current = null;

            markersRef.current = {
                pickup: null,
                destination: null,
                live: null,
            };

            polylineRef.current = null;
        };
    }, []);

    // Create custom marker icons
    const createMarkerIcon = (color, type) => {
        const L = leafletRef.current;

        if (!L) return null;

        return L.divIcon({
            className: "custom-map-marker",

            html: `
                <div style="
                    position:relative;
                    width:40px;
                    height:48px;
                    display:flex;
                    justify-content:center;
                    align-items:flex-start;
                ">
                    <div style="
                        width:30px;
                        height:30px;
                        background:${color};
                        border:3px solid white;
                        border-radius:50% 50% 50% 0;
                        transform:rotate(-45deg);
                        box-shadow:0 3px 9px rgba(0,0,0,0.35);
                        display:flex;
                        align-items:center;
                        justify-content:center;
                    ">
                        <div style="
                            width:9px;
                            height:9px;
                            background:white;
                            border-radius:50%;
                        "></div>
                    </div>

                    <div style="
                        position:absolute;
                        top:35px;
                        width:7px;
                        height:7px;
                        background:${color};
                        border-radius:50%;
                        border:1px solid white;
                    "></div>
                </div>
            `,

            iconSize: [40, 48],
            iconAnchor: [20, 48],
            popupAnchor: [0, -45],
        });
    };

    // Create or update pickup marker
    useEffect(() => {
        const L = leafletRef.current;
        const map = mapInstance.current;

        if (!L || !map) return;

        if (!location) {
            if (markersRef.current.pickup) {
                map.removeLayer(markersRef.current.pickup);
                markersRef.current.pickup = null;
            }
            return;
        }

        const position = [
            location.latitude,
            location.longitude,
        ];

        if (!markersRef.current.pickup) {
            const marker = L.marker(position, {
                draggable: true,
                icon: createMarkerIcon("#0F9D58", "pickup"),
                zIndexOffset: 1000,
            }).addTo(map);

            marker.bindPopup("Pickup Location");

            marker.on("dragend", () => {
                const point = marker.getLatLng();

                onPickupChange?.({
                    latitude: point.lat,
                    longitude: point.lng,
                });
            });

            markersRef.current.pickup = marker;
        } else {
            markersRef.current.pickup.setLatLng(position);
        }
    }, [location, onPickupChange]);

    // Create or update destination marker
    useEffect(() => {
        const L = leafletRef.current;
        const map = mapInstance.current;

        if (!L || !map) return;

        if (!destination) {
            if (markersRef.current.destination) {
                map.removeLayer(markersRef.current.destination);
                markersRef.current.destination = null;
            }
            return;
        }

        const position = [
            destination.latitude,
            destination.longitude,
        ];

        if (!markersRef.current.destination) {
            const marker = L.marker(position, {
                draggable: true,
                icon: createMarkerIcon("#FF5722", "destination"),
                zIndexOffset: 1100,
            }).addTo(map);

            marker.bindPopup("Destination");

            marker.on("dragend", () => {
                const point = marker.getLatLng();

                onDestinationChange?.({
                    latitude: point.lat,
                    longitude: point.lng,
                });
            });

            markersRef.current.destination = marker;
        } else {
            markersRef.current.destination.setLatLng(position);
        }
    }, [destination, onDestinationChange]);

    // Create or update live GPS marker

    // Create or update live GPS marker
    useEffect(() => {
        const L = leafletRef.current;
        const map = mapInstance.current;

        if (!L || !map) return;

        if (
            !liveLocation ||
            !Number.isFinite(Number(liveLocation.latitude)) ||
            !Number.isFinite(Number(liveLocation.longitude))
        ) {
            if (markersRef.current.live) {
                map.removeLayer(markersRef.current.live);
                markersRef.current.live = null;
            }
            return;
        }

        const position = [
            Number(liveLocation.latitude),
            Number(liveLocation.longitude),
        ];



        const liveIcon = L.divIcon({
            className: "google-live-marker",
            html: `
        <div style="
            width: 42px;
            height: 52px;
            display: flex;
            align-items: flex-start;
            justify-content: center;
        ">
            <div style="
                width: 34px;
                height: 34px;
                background: #4285F4;
                border: 3px solid white;
                border-radius: 50% 50% 50% 0;
                transform: rotate(-45deg);
                box-shadow: 0 3px 8px rgba(0,0,0,0.35);
                display: flex;
                align-items: center;
                justify-content: center;
            ">
                <div style="
                    width: 10px;
                    height: 10px;
                    background: white;
                    border-radius: 50%;
                "></div>
            </div>
        </div>
    `,
            iconSize: [42, 52],
            iconAnchor: [21, 48],
            popupAnchor: [0, -48],
        });


        if (!markersRef.current.live) {
            markersRef.current.live = L.marker(position, {
                icon: liveIcon,
                interactive: true,
                keyboard: false,
                zIndexOffset: 10000,
                pane: "markerPane",
            })
                .addTo(map)
                .bindPopup("Your Live Location");
        } else {
            markersRef.current.live.setLatLng(position);
            markersRef.current.live.setZIndexOffset(10000);
        }

    }, [
        liveLocation?.latitude,
        liveLocation?.longitude,
    ]);


    // Draw actual road route
    useEffect(() => {
        const L = leafletRef.current;
        const map = mapInstance.current;

        if (!L || !map) return;

        if (polylineRef.current) {
            map.removeLayer(polylineRef.current);
            polylineRef.current = null;
        }

        if (coordinates.length > 1) {
            const points = coordinates.map((point) => [
                point.latitude,
                point.longitude,
            ]);

            polylineRef.current = L.polyline(points, {
                color: "#ff0000ff",
                weight: 4,
                opacity: 1,
                lineCap: "round",
                lineJoin: "round",
            }).addTo(map);
        }
    }, [coordinates]);

    // Automatically position map around selected locations
    useEffect(() => {
        const L = leafletRef.current;
        const map = mapInstance.current;

        if (!L || !map) return;

        const points = [];

        if (location) {
            points.push([
                location.latitude,
                location.longitude,
            ]);
        }

        if (destination) {
            points.push([
                destination.latitude,
                destination.longitude,
            ]);
        }

        if (points.length === 2) {
            map.fitBounds(
                L.latLngBounds(points),
                {
                    padding: [65, 65],
                    maxZoom: 15,
                    animate: true,
                }
            );
        } else if (points.length === 1) {
            map.setView(points[0], 15, {
                animate: true,
            });
        } else if (liveLocation) {
            map.setView(
                [
                    liveLocation.latitude,
                    liveLocation.longitude,
                ],
                15
            );
        }

        setTimeout(() => {
            map.invalidateSize();
        }, 200);

    }, [location,
        destination,
        liveLocation?.latitude,
        liveLocation?.longitude]);

    return (
        <View style={{ flex: 1 }}>
            <div
                ref={mapRef}
                style={{
                    width: "100%",
                    height: "100%",
                    minHeight: 330,
                    position: "relative",
                    zIndex: 0,
                }}
            />
        </View>
    );
}
