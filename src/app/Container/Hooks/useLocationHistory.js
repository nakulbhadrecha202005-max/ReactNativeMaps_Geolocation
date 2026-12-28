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

function getTodayDateKey() {
    const date = new Date();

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

    return (
        earthRadius *
        2 *
        Math.atan2(Math.sqrt(a), Math.sqrt(1 - a))
    );
}

export default function useLocationHistory(location) {
    const [userId, setUserId] = useState(null);
    const [userName, setUserName] = useState("");
    const [dateKey, setDateKey] = useState(getTodayDateKey());

    const [coordinates, setCoordinates] = useState([]);
    const [historyLoading, setHistoryLoading] = useState(true);
    const [historyError, setHistoryError] = useState(null);

    const historyReady = useRef(false);
    const lastSavedLocation = useRef(null);
    const savingLocation = useRef(false);

    // Get authenticated user
    useEffect(() => {
        const unsubscribe = onAuthStateChanged(auth, (user) => {
            if (user) {
                setUserId(user.uid);
                setUserName(
                    user.displayName ||
                    user.email?.split("@")[0] ||
                    "User"
                );
            } else {
                setUserId(null);
                setUserName("");
            }
        });

        return unsubscribe;
    }, []);

    // Update the date key when a new day begins and GPS updates
    useEffect(() => {
        const today = getTodayDateKey();

        if (today !== dateKey) {
            setDateKey(today);
        }
    }, [location, dateKey]);

    // Load today's saved history from Firestore
    useEffect(() => {
        if (!userId) {
            setCoordinates([]);
            setHistoryLoading(false);
            historyReady.current = false;
            lastSavedLocation.current = null;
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
            dateKey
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
                        savedPoints.length > 0
                            ? savedPoints[savedPoints.length - 1]
                            : null;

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

        // Create or update daily metadata without overwriting startedAt
        setDoc(
            dayRef,
            {
                userId,
                userName,
                dateKey,
                lastUpdatedAt: serverTimestamp(),
            },
            { merge: true }
        ).catch((error) => {
            console.log("Daily document error:", error);
            setHistoryError(error.message);
        });

        return () => {
            unsubscribe();
            historyReady.current = false;
        };
    }, [userId, userName, dateKey]);

    // Save new GPS points into today's history
    useEffect(() => {
        if (
            !location ||
            !userId ||
            historyLoading ||
            !historyReady.current
        ) {
            return;
        }

        if (savingLocation.current) {
            return;
        }

        const newPoint = {
            latitude: location.latitude,
            longitude: location.longitude,
        };

        const previousPoint = lastSavedLocation.current;

        // Do not save another point if the movement is less than 5 metres
        if (previousPoint) {
            const distance = getDistance(previousPoint, newPoint);

            if (distance < 5) {
                return;
            }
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
                    dateKey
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
                        dateKey,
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
    }, [location, userId, userName, dateKey, historyLoading]);

    return {
        coordinates,
        historyLoading,
        historyError,
        userId,
        dateKey,
    };
}