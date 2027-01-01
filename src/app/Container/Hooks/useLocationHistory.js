import { onAuthStateChanged } from "firebase/auth";
import {
    addDoc,
    collection,
    doc,
    onSnapshot,
    orderBy,
    query,
    serverTimestamp,
    setDoc,
} from "firebase/firestore";
import { useEffect, useRef, useState } from "react";

import { auth, db } from "../../context/firebase";

export function getDateKey(date = new Date()) {
    const year = date.getFullYear();
    const month = String(date.getMonth() + 1).padStart(2, "0");
    const day = String(date.getDate()).padStart(2, "0");

    return `${year}-${month}-${day}`;
}

function getDistance(point1, point2) {
    const earthRadius = 6371000;

    const lat1 = (point1.latitude * Math.PI) / 180;
    const lat2 = (point2.latitude * Math.PI) / 180;

    const differenceLat =
        ((point2.latitude - point1.latitude) * Math.PI) / 180;

    const differenceLng =
        ((point2.longitude - point1.longitude) * Math.PI) / 180;

    const a =
        Math.sin(differenceLat / 2) ** 2 +
        Math.cos(lat1) *
        Math.cos(lat2) *
        Math.sin(differenceLng / 2) ** 2;

    return earthRadius * 2 *
        Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

export default function useLocationHistory(
    location,
    selectedDateKey = getDateKey()
) {
    const [userId, setUserId] = useState(null);
    const [userName, setUserName] = useState("");

    const [coordinates, setCoordinates] = useState([]);
    const [historyLoading, setHistoryLoading] = useState(true);
    const [historyError, setHistoryError] = useState(null);

    const historyReady = useRef(false);
    const lastSavedLocation = useRef(null);
    const savingLocation = useRef(false);

    const todayKey = getDateKey();
    const isToday = selectedDateKey === todayKey;

    // Authentication
    useEffect(() => {
        const unsubscribe = onAuthStateChanged(auth, (user) => {
            setUserId(user?.uid || null);

            setUserName(
                user?.displayName ||
                user?.email?.split("@")[0] ||
                "User"
            );
        });

        return unsubscribe;
    }, []);

    // Load selected day's history
    useEffect(() => {
        if (!userId) {
            setCoordinates([]);
            setHistoryLoading(false);
            return;
        }

        setCoordinates([]);
        setHistoryLoading(true);
        setHistoryError(null);

        historyReady.current = false;
        lastSavedLocation.current = null;

        const dayRef = doc(
            db,
            "tracking_history",
            userId,
            "days",
            selectedDateKey
        );

        const pointsRef = collection(dayRef, "points");

        const pointsQuery = query(
            pointsRef,
            orderBy("createdAt", "asc")
        );

        let firstSnapshot = true;

        const unsubscribe = onSnapshot(
            pointsQuery,
            (snapshot) => {
                const savedPoints = snapshot.docs.map((pointDoc) => {
                    const data = pointDoc.data();

                    return {
                        id: pointDoc.id,
                        latitude: data.latitude,
                        longitude: data.longitude,
                        accuracy: data.accuracy ?? null,
                        createdAt: data.createdAt,
                    };
                });

                setCoordinates(savedPoints);

                if (firstSnapshot) {
                    const lastPoint =
                        savedPoints[savedPoints.length - 1];

                    lastSavedLocation.current = lastPoint
                        ? {
                            latitude: lastPoint.latitude,
                            longitude: lastPoint.longitude,
                        }
                        : null;

                    firstSnapshot = false;
                    historyReady.current = true;
                    setHistoryLoading(false);
                }
            },
            (error) => {
                console.log("History loading error:", error);

                setHistoryError(error.message);
                setHistoryLoading(false);
                historyReady.current = false;
            }
        );

        return () => {
            unsubscribe();
            historyReady.current = false;
        };
    }, [userId, selectedDateKey]);

    // Save GPS locations only for today
    useEffect(() => {
        if (
            !location ||
            !userId ||
            !isToday ||
            !historyReady.current ||
            savingLocation.current
        ) {
            return;
        }

        const newPoint = {
            latitude: location.latitude,
            longitude: location.longitude,
        };

        const previousPoint = lastSavedLocation.current;

        if (previousPoint) {
            const distance = getDistance(previousPoint, newPoint);

            if (distance < 5) return;
        }

        const savePoint = async () => {
            savingLocation.current = true;

            const oldPoint = lastSavedLocation.current;
            lastSavedLocation.current = newPoint;

            try {
                const dayRef = doc(
                    db,
                    "tracking_history",
                    userId,
                    "days",
                    selectedDateKey
                );

                const pointsRef = collection(dayRef, "points");

                await addDoc(pointsRef, {
                    latitude: newPoint.latitude,
                    longitude: newPoint.longitude,
                    accuracy: location.accuracy ?? null,
                    createdAt: Date.now(),
                });

                await setDoc(
                    dayRef,
                    {
                        userId,
                        userName,
                        dateKey: selectedDateKey,
                        lastLocation: newPoint,
                        lastUpdatedAt: serverTimestamp(),
                    },
                    { merge: true }
                );
            } catch (error) {
                console.log("Location saving error:", error);

                lastSavedLocation.current = oldPoint;
                setHistoryError(error.message);
            } finally {
                savingLocation.current = false;
            }
        };

        savePoint();
    }, [
        location,
        userId,
        userName,
        selectedDateKey,
        isToday,
    ]);

    return {
        coordinates,
        historyLoading,
        historyError,
        userId,
        dateKey: selectedDateKey,
        isToday,
    };
}