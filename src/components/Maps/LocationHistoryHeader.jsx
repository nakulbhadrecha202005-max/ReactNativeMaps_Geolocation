
import React, { useState } from "react";
import {
    Modal,
    Platform,
    ScrollView,
    StyleSheet,
    Text,
    TouchableOpacity,
    View,
} from "react-native";
import { Ionicons } from "@expo/vector-icons";

export default function LocationHistoryHeader({
    dateKey,
    totalPoints,
    isToday,
    onNext,
    onDateChange,
}) {
    const [calendarVisible, setCalendarVisible] = useState(false);

    const selectedDate = new Date(`${dateKey}T12:00:00`);

    const [monthDate, setMonthDate] = useState(
        new Date(selectedDate.getFullYear(), selectedDate.getMonth(), 1)
    );

    const today = new Date();

    const year = monthDate.getFullYear();
    const month = monthDate.getMonth();

    const firstDay = new Date(year, month, 1).getDay();
    const totalDays = new Date(year, month + 1, 0).getDate();

    const monthName = monthDate.toLocaleDateString("en-IN", {
        month: "long",
        year: "numeric",
    });

    const changeMonth = (value) => {
        setMonthDate(new Date(year, month + value, 1));
    };

    const selectDate = (day) => {
        const newDate = new Date(year, month, day);

        const newKey = [
            newDate.getFullYear(),
            String(newDate.getMonth() + 1).padStart(2, "0"),
            String(newDate.getDate()).padStart(2, "0"),
        ].join("-");

        onDateChange?.(newKey);
        setCalendarVisible(false);
    };

    const isFutureMonth =
        year > today.getFullYear() ||
        (year === today.getFullYear() && month >= today.getMonth());

    const weekdays = ["S", "M", "T", "W", "T", "F", "S"];

    return (
        <>
            <View style={styles.container}>
                <View style={styles.info}>
                    <Text style={styles.heading}>
                        Location History
                    </Text>

                    <Text style={styles.date}>
                        {selectedDate.toLocaleDateString("en-IN", {
                            day: "numeric",
                            month: "short",
                            year: "numeric",
                        })}{" "}
                        · {totalPoints} points
                    </Text>
                </View>

                <View style={styles.actions}>
                    <TouchableOpacity
                        style={styles.calendarButton}
                        onPress={() => {
                            setMonthDate(
                                new Date(
                                    selectedDate.getFullYear(),
                                    selectedDate.getMonth(),
                                    1
                                )
                            );
                            setCalendarVisible(true);
                        }}
                        activeOpacity={0.7}
                    >
                        <Ionicons
                            name="calendar-outline"
                            size={19}
                            color="#303841"
                        />
                    </TouchableOpacity>

                    <TouchableOpacity
                        style={[
                            styles.todayButton,
                            isToday && styles.disabledButton,
                        ]}
                        onPress={onNext}
                        disabled={isToday}
                    >
                        <Text style={styles.todayText}>Today</Text>
                    </TouchableOpacity>
                </View>
            </View>

            <Modal
                visible={calendarVisible}
                transparent
                animationType="fade"
                onRequestClose={() => setCalendarVisible(false)}
            >
                <TouchableOpacity
                    style={styles.overlay}
                    activeOpacity={1}
                    onPress={() => setCalendarVisible(false)}
                >
                    <TouchableOpacity
                        activeOpacity={1}
                        style={styles.calendarCard}
                        onPress={() => { }}
                    >
                        <View style={styles.calendarHeader}>
                            <Text style={styles.calendarTitle}>
                                Select date
                            </Text>

                            <TouchableOpacity
                                onPress={() => setCalendarVisible(false)}
                            >
                                <Ionicons
                                    name="close"
                                    size={23}
                                    color="#303841"
                                />
                            </TouchableOpacity>
                        </View>

                        <View style={styles.monthRow}>
                            <TouchableOpacity
                                onPress={() => changeMonth(-1)}
                                style={styles.monthButton}
                            >
                                <Ionicons
                                    name="chevron-back"
                                    size={20}
                                    color="#303841"
                                />
                            </TouchableOpacity>

                            <Text style={styles.monthText}>
                                {monthName}
                            </Text>

                            <TouchableOpacity
                                disabled={isFutureMonth}
                                onPress={() => changeMonth(1)}
                                style={styles.monthButton}
                            >
                                <Ionicons
                                    name="chevron-forward"
                                    size={20}
                                    color={
                                        isFutureMonth
                                            ? "#BBBBBB"
                                            : "#303841"
                                    }
                                />
                            </TouchableOpacity>
                        </View>

                        <View style={styles.daysGrid}>
                            {weekdays.map((day, index) => (
                                <View
                                    key={index}
                                    style={styles.dayCell}
                                >
                                    <Text style={styles.weekday}>
                                        {day}
                                    </Text>
                                </View>
                            ))}

                            {Array.from(
                                { length: firstDay },
                                (_, index) => (
                                    <View
                                        key={`empty-${index}`}
                                        style={styles.dayCell}
                                    />
                                )
                            )}

                            {Array.from(
                                { length: totalDays },
                                (_, index) => {
                                    const day = index + 1;

                                    const isSelected =
                                        selectedDate.getFullYear() === year &&
                                        selectedDate.getMonth() === month &&
                                        selectedDate.getDate() === day;

                                    const isFuture =
                                        new Date(
                                            year,
                                            month,
                                            day
                                        ) > today;

                                    return (
                                        <TouchableOpacity
                                            key={day}
                                            disabled={isFuture}
                                            onPress={() => selectDate(day)}
                                            style={[
                                                styles.dayCell,
                                                isSelected &&
                                                styles.selectedDay,
                                            ]}
                                        >
                                            <Text
                                                style={[
                                                    styles.dayText,
                                                    isSelected &&
                                                    styles.selectedDayText,
                                                    isFuture &&
                                                    styles.disabledDayText,
                                                ]}
                                            >
                                                {day}
                                            </Text>
                                        </TouchableOpacity>
                                    );
                                }
                            )}
                        </View>

                        <TouchableOpacity
                            style={styles.cancelButton}
                            onPress={() => setCalendarVisible(false)}
                        >
                            <Text style={styles.cancelText}>Close</Text>
                        </TouchableOpacity>
                    </TouchableOpacity>
                </TouchableOpacity>
            </Modal>
        </>
    );
}

const styles = StyleSheet.create({
    container: {
        backgroundColor: "#FFFFFF",
        borderRadius: 14,
        paddingHorizontal: 13,
        paddingVertical: 10,
        marginHorizontal: 12,
        marginVertical: 8,
        flexDirection: "row",
        alignItems: "center",
        justifyContent: "space-between",
        alignSelf: "flex-start",
        minWidth: 260,
        maxWidth: 350,
        elevation: 4,
        shadowColor: "#000",
        shadowOpacity: 0.1,
        shadowRadius: 6,
        shadowOffset: { width: 0, height: 2 },
    },
    info: {
        flex: 1,
        gap: 3,
    },
    heading: {
        fontSize: 14,
        fontWeight: "700",
        color: "#303841",
    },
    date: {
        fontSize: 11,
        color: "#777777",
    },
    actions: {
        flexDirection: "row",
        alignItems: "center",
        gap: 7,
        marginLeft: 8,
    },
    calendarButton: {
        width: 35,
        height: 35,
        borderRadius: 9,
        backgroundColor: "#EFE8DD",
        justifyContent: "center",
        alignItems: "center",
    },
    todayButton: {
        backgroundColor: "#76ABAE",
        paddingHorizontal: 12,
        paddingVertical: 10,
        borderRadius: 9,
    },
    disabledButton: {
        opacity: 0.55,
    },
    todayText: {
        fontSize: 12,
        fontWeight: "700",
        color: "#303841",
    },
    overlay: {
        flex: 1,
        backgroundColor: "rgba(0,0,0,0.4)",
        justifyContent: "center",
        alignItems: "center",
        padding: 20,
    },
    calendarCard: {
        width: "100%",
        maxWidth: 340,
        backgroundColor: "#FFFFFF",
        borderRadius: 18,
        padding: 18,
        elevation: 10,
    },
    calendarHeader: {
        flexDirection: "row",
        justifyContent: "space-between",
        alignItems: "center",
    },
    calendarTitle: {
        fontSize: 18,
        fontWeight: "700",
        color: "#303841",
    },
    monthRow: {
        flexDirection: "row",
        justifyContent: "space-between",
        alignItems: "center",
        marginVertical: 18,
    },
    monthText: {
        fontSize: 15,
        fontWeight: "700",
        color: "#303841",
    },
    monthButton: {
        padding: 8,
    },
    daysGrid: {
        flexDirection: "row",
        flexWrap: "wrap",
    },
    dayCell: {
        width: "14.2857%",
        height: 42,
        justifyContent: "center",
        alignItems: "center",
    },
    weekday: {
        fontSize: 12,
        fontWeight: "700",
        color: "#777777",
    },
    dayText: {
        fontSize: 13,
        color: "#303841",
    },
    selectedDay: {
        backgroundColor: "#76ABAE",
        borderRadius: 22,
    },
    selectedDayText: {
        fontWeight: "700",
        color: "#FFFFFF",
    },
    disabledDayText: {
        color: "#CCCCCC",
    },
    cancelButton: {
        alignSelf: "flex-end",
        paddingHorizontal: 12,
        paddingVertical: 10,
        marginTop: 10,
    },
    cancelText: {
        color: "#303841",
        fontWeight: "600",
    },
});
