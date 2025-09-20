import { StatusBar } from "expo-status-bar";
import React, { useEffect, useRef, useState } from "react";
import {
    Alert,
    Platform,
    Pressable,
    StyleSheet,
    Text,
    TextInput,
    View,
} from "react-native";
import * as Notifications from "expo-notifications";
import AsyncStorage from "@react-native-async-storage/async-storage";

// Global notification handler
Notifications.setNotificationHandler({
    handleNotification: async () => ({
        shouldShowAlert: true,
        shouldPlaySound: true,
        shouldSetBadge: false,
    }),
});

const STORAGE_KEYS = {
    scheduledId: "ALARM_SCHEDULED_ID",
    scheduledTime: "ALARM_SCHEDULED_TIME",
};

export default function AlarmClock() {
    const notificationResponseListenerRef = useRef(null);
    const notificationReceivedListenerRef = useRef(null);

    const [hourInput, setHourInput] = useState("");
    const [minuteInput, setMinuteInput] = useState("");
    const [periodInput, setPeriodInput] = useState("AM"); // "AM" | "PM"
    const [scheduledNotificationId, setScheduledNotificationId] = useState(null);
    const [hasPermission, setHasPermission] = useState(false);

    useEffect(() => {
        initializeAsync();

        // Listeners
        notificationReceivedListenerRef.current =
            Notifications.addNotificationReceivedListener(() => {
                // No-op for now; could update UI or analytics
            });

        notificationResponseListenerRef.current =
            Notifications.addNotificationResponseReceivedListener(() => {
                // Handle user tapping the notification if needed
            });

        return () => {
            if (notificationReceivedListenerRef.current) {
                Notifications.removeNotificationSubscription(
                    notificationReceivedListenerRef.current
                );
            }
            if (notificationResponseListenerRef.current) {
                Notifications.removeNotificationSubscription(
                    notificationResponseListenerRef.current
                );
            }
        };
    }, []);

    async function initializeAsync() {
        await ensureAndroidChannelAsync();
        await loadPersistedAlarmAsync();
        await ensurePermissionsAsync();
    }

    async function ensureAndroidChannelAsync() {
        if (Platform.OS !== "android") return;
        await Notifications.setNotificationChannelAsync("alarm-default", {
            name: "Alarms",
            importance: Notifications.AndroidImportance.HIGH,
            sound: "default",
            bypassDnd: true,
            vibrationPattern: [250, 250, 250, 250],
            lockscreenVisibility: Notifications.AndroidNotificationVisibility.PUBLIC,
        });
    }

    async function ensurePermissionsAsync() {
        const settings = await Notifications.getPermissionsAsync();
        if (settings.granted || settings.ios?.status === Notifications.IosAuthorizationStatus.AUTHORIZED) {
            setHasPermission(true);
            return true;
        }
        const request = await Notifications.requestPermissionsAsync();
        const granted =
            request.granted ||
            request.ios?.status === Notifications.IosAuthorizationStatus.AUTHORIZED ||
            request.ios?.status === Notifications.IosAuthorizationStatus.PROVISIONAL;
        setHasPermission(Boolean(granted));
        if (!granted) {
            Alert.alert(
                "Permission required",
                "Please enable notifications in system settings to use the alarm."
            );
        }
        return Boolean(granted);
    }

    function validateInputs() {
        const hour = parseInt(hourInput, 10);
        const minute = parseInt(minuteInput, 10);
        const period = periodInput.toUpperCase();

        if (Number.isNaN(hour) || hour < 1 || hour > 12) {
            Alert.alert("Invalid hour", "Hour must be between 1 and 12.");
            return null;
        }
        if (Number.isNaN(minute) || minute < 0 || minute > 59) {
            Alert.alert("Invalid minute", "Minute must be between 0 and 59.");
            return null;
        }
        if (period !== "AM" && period !== "PM") {
            Alert.alert("Invalid period", "Period must be AM or PM.");
            return null;
        }
        return { hour, minute, period };
    }

    function toTwentyFourHour(hour12, period) {
        const base = hour12 % 12; // 12 -> 0
        return base + (period === "PM" ? 12 : 0);
    }

    async function scheduleDailyAlarmAsync() {
        const valid = validateInputs();
        if (!valid) return;

        const permissionOk = await ensurePermissionsAsync();
        if (!permissionOk) return;

        if (scheduledNotificationId) {
            Alert.alert("Alarm active", "Please cancel the current alarm first.");
            return;
        }

        const { hour, minute, period } = valid;
        const hour24 = toTwentyFourHour(hour, period);

        const identifier = await Notifications.scheduleNotificationAsync({
            content: {
                title: "Alarm",
                body: "Time to wake up",
                sound: Platform.select({ ios: "default", android: undefined }),
                data: { type: "daily-alarm" },
            },
            trigger: {
                channelId: Platform.OS === "android" ? "alarm-default" : undefined,
                hour: hour24,
                minute,
                repeats: true,
            },
        });

        setScheduledNotificationId(identifier);
        await AsyncStorage.setItem(STORAGE_KEYS.scheduledId, identifier);
        await AsyncStorage.setItem(
            STORAGE_KEYS.scheduledTime,
            JSON.stringify({ hour, minute, period })
        );

        Alert.alert("Alarm set", `Daily at ${formatTime({ hour, minute, period })}`);
    }

    async function cancelAlarmAsync() {
        if (!scheduledNotificationId) {
            Alert.alert("No alarm", "There is no active alarm to cancel.");
            return;
        }
        await Notifications.cancelScheduledNotificationAsync(scheduledNotificationId);
        setScheduledNotificationId(null);
        await AsyncStorage.removeItem(STORAGE_KEYS.scheduledId);
        await AsyncStorage.removeItem(STORAGE_KEYS.scheduledTime);
        Alert.alert("Alarm canceled", "The active alarm has been canceled.");
    }

    async function loadPersistedAlarmAsync() {
        const id = await AsyncStorage.getItem(STORAGE_KEYS.scheduledId);
        const timeJson = await AsyncStorage.getItem(STORAGE_KEYS.scheduledTime);
        if (id) setScheduledNotificationId(id);
        if (timeJson) {
            try {
                const parsed = JSON.parse(timeJson);
                if (typeof parsed?.hour === "number") setHourInput(String(parsed.hour));
                if (typeof parsed?.minute === "number") setMinuteInput(String(parsed.minute));
                if (typeof parsed?.period === "string") setPeriodInput(parsed.period);
            } catch {
                // ignore corrupt
            }
        }
    }

    function formatTime({ hour, minute, period }) {
        const hh = String(hour).padStart(2, "0");
        const mm = String(minute).padStart(2, "0");
        return `${hh}:${mm} ${period}`;
    }

    const isAlarmActive = Boolean(scheduledNotificationId);

    return (
        <View style={styles.container}>
            <StatusBar style="auto" />
            <Text style={styles.title}>Alarm Clock</Text>

            <View style={styles.inputsRow}>
                <TextInput
                    style={styles.input}
                    placeholder="HH"
                    keyboardType="number-pad"
                    maxLength={2}
                    value={hourInput}
                    onChangeText={setHourInput}
                />
                <Text style={styles.colon}>:</Text>
                <TextInput
                    style={styles.input}
                    placeholder="MM"
                    keyboardType="number-pad"
                    maxLength={2}
                    value={minuteInput}
                    onChangeText={setMinuteInput}
                />
                <TextInput
                    style={[styles.input, styles.periodInput]}
                    placeholder="AM/PM"
                    autoCapitalize="characters"
                    maxLength={2}
                    value={periodInput}
                    onChangeText={(t) => setPeriodInput(t.toUpperCase())}
                />
            </View>

            <Text style={styles.statusText}>
                {isAlarmActive
                    ? `Active: Daily at ${formatTime({
                          hour: parseInt(hourInput || "0", 10) || 0,
                          minute: parseInt(minuteInput || "0", 10) || 0,
                          period: periodInput || "AM",
                      })}`
                    : "No active alarm"}
            </Text>

            <View style={styles.buttonsRow}>
                <Pressable
                    style={[styles.button, isAlarmActive && styles.buttonDisabled]}
                    onPress={scheduleDailyAlarmAsync}
                    disabled={isAlarmActive}
                >
                    <Text style={styles.buttonText}>Schedule Alarm</Text>
                </Pressable>

                <Pressable
                    style={[styles.button, !isAlarmActive && styles.buttonDisabled]}
                    onPress={cancelAlarmAsync}
                    disabled={!isAlarmActive}
                >
                    <Text style={styles.buttonText}>Cancel Alarm</Text>
                </Pressable>
            </View>

            {!hasPermission && (
                <Text style={styles.permissionWarning}>
                    Notifications are disabled. Scheduling will prompt for permission.
                </Text>
            )}
        </View>
    );
}

const styles = StyleSheet.create({
    container: {
        flex: 1,
        backgroundColor: "#0f172a",
        alignItems: "center",
        justifyContent: "center",
        paddingHorizontal: 24,
        gap: 16,
    },
    title: {
        color: "#e2e8f0",
        fontSize: 28,
        fontWeight: "700",
        marginBottom: 12,
    },
    inputsRow: {
        flexDirection: "row",
        alignItems: "center",
        gap: 8,
    },
    input: {
        width: 72,
        height: 48,
        borderRadius: 8,
        backgroundColor: "#1e293b",
        color: "#e2e8f0",
        paddingHorizontal: 12,
        fontSize: 18,
        borderWidth: 1,
        borderColor: "#334155",
    },
    periodInput: {
        width: 84,
        textAlign: "center",
    },
    colon: {
        color: "#94a3b8",
        fontSize: 24,
        marginHorizontal: 6,
    },
    buttonsRow: {
        flexDirection: "row",
        gap: 12,
        marginTop: 8,
    },
    button: {
        backgroundColor: "#2563eb",
        paddingHorizontal: 16,
        paddingVertical: 12,
        borderRadius: 8,
    },
    buttonDisabled: {
        backgroundColor: "#1e40af",
        opacity: 0.6,
    },
    buttonText: {
        color: "#e2e8f0",
        fontWeight: "600",
    },
    statusText: {
        color: "#cbd5e1",
        marginTop: 8,
    },
    permissionWarning: {
        color: "#fbbf24",
        marginTop: 12,
        textAlign: "center",
    },
});