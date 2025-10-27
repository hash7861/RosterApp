// app/(tabs)/records.tsx
import React, { useEffect, useState } from "react";
import {
  View,
  Text,
  StyleSheet,
  Dimensions,
  ActivityIndicator,
  Alert,
  ScrollView,
} from "react-native";
import { Picker } from "@react-native-picker/picker";
import { Calendar } from "react-native-calendars";
import { BarChart } from "react-native-chart-kit";
import db, { initDB } from "../../src/db";

// ---------- Types ----------
interface ClassItem {
  id: number;
  name: string;
}

interface StudentItem {
  id: number;
  name: string;
  photo_uri: string | null;
}

interface RecordItem {
  id: number | string;
  name: string;
  status: "Present" | "Absent" | "Unknown";
}

// ---------- Component ----------
export default function RecordsScreen() {
  const [classes, setClasses] = useState<ClassItem[]>([]);
  const [selectedClass, setSelectedClass] = useState<number | null>(null);
  const [selectedDate, setSelectedDate] = useState<string>("");
  const [records, setRecords] = useState<RecordItem[]>([]);
  const [summary, setSummary] = useState({ present: 0, absent: 0, unknown: 0 });
  const [loading, setLoading] = useState(false);
  const [markedDates, setMarkedDates] = useState<any>({});

  // ✅ Load classes once
  useEffect(() => {
    (async () => {
      try {
        await initDB();
        const result = await db?.getAllAsync("SELECT * FROM classes");
        if (result) setClasses(result as ClassItem[]);
      } catch (err) {
        console.error("❌ Error loading classes:", err);
      }
    })();
  }, []);

  // ✅ Refresh attendance when date or class changes
  useEffect(() => {
    if (selectedClass && selectedDate) loadAttendance();
  }, [selectedClass, selectedDate]);

  // ✅ Mark all dates that have attendance records
  useEffect(() => {
    if (selectedClass) refreshMarkedDates();
  }, [selectedClass]);

  // ---------- Core Logic ----------
  const loadAttendance = async () => {
    if (!db || !selectedClass || !selectedDate) return;
    setLoading(true);

    try {
      // Get saved attendance photo (optional)
      const photoResult = await db.getFirstAsync(
        "SELECT photo_uri FROM attendance_photos WHERE class_id = ? AND date = ?",
        [selectedClass, selectedDate]
      );
      const attendancePhotoUri = (photoResult as any)?.photo_uri ?? null;

      // Fetch all students for the class
      const students = (await db.getAllAsync(
        "SELECT id, name, photo_uri FROM students WHERE class_id = ?",
        [selectedClass]
      )) as StudentItem[];

      // ✅ Fetch saved attendance statuses (do NOT recompute)
      const attendance = (await db.getAllAsync(
        "SELECT student_id, status FROM attendance WHERE class_id = ? AND date = ?",
        [selectedClass, selectedDate]
      )) as { student_id: number; status: number | null }[];

      // Merge student list with their saved attendance records
      const merged: RecordItem[] = students.map((s) => {
        const record = attendance.find((a) => a.student_id === s.id);
        let status: "Present" | "Absent" | "Unknown" = "Unknown";
        if (record && record.status === 1) status = "Present";
        else if (record && record.status === 0) status = "Absent";
        return { id: s.id, name: s.name, status };
      });

      // Calculate summary counts
      const present = merged.filter((r) => r.status === "Present").length;
      const absent = merged.filter((r) => r.status === "Absent").length;
      const unknown = merged.filter((r) => r.status === "Unknown").length;

      setSummary({ present, absent, unknown });
      setRecords(merged);

      // Highlight the selected date on calendar
      const newMarked = { ...markedDates };
      if (present > 0)
        newMarked[selectedDate] = { selected: true, selectedColor: "#4CAF50" };
      else if (absent > 0)
        newMarked[selectedDate] = { selected: true, selectedColor: "#9E9E9E" };
      else
        newMarked[selectedDate] = { selected: true, selectedColor: "#2196F3" };
      setMarkedDates(newMarked);

      console.log("📊 Loaded saved attendance:", merged);
      if (attendancePhotoUri)
        console.log("🖼️ Attendance photo for this date:", attendancePhotoUri);
    } catch (err) {
      console.error("❌ Error loading attendance:", err);
      Alert.alert("Error", "Failed to load attendance data.");
    } finally {
      setLoading(false);
    }
  };

  const refreshMarkedDates = async () => {
    if (!db || !selectedClass) return;
    try {
      const rows = (await db.getAllAsync(
        "SELECT date FROM attendance_photos WHERE class_id = ?",
        [selectedClass]
      )) as { date: string }[];
      const marks: any = {};
      rows.forEach((r) => {
        marks[r.date] = { selected: true, selectedColor: "#9E9E9E" };
      });
      setMarkedDates(marks);
    } catch (err) {
      console.error("❌ Error refreshing marked dates:", err);
    }
  };

  // ---------- UI Rendering ----------
  const chartData = {
    labels: ["Present", "Absent", "Unknown"],
    datasets: [{ data: [summary.present, summary.absent, summary.unknown] }],
  };

  const getStatusColor = (status: string) =>
    status === "Present" ? "green" : status === "Absent" ? "red" : "blue";

  return (
    <ScrollView
      style={styles.container}
      contentContainerStyle={{ paddingBottom: 60 }}
      showsVerticalScrollIndicator={false}
    >
      <Text style={styles.header}>📊 Attendance Records</Text>

      {/* Class Picker */}
      <View style={styles.pickerContainer}>
        <Picker
          selectedValue={selectedClass}
          onValueChange={(val) => setSelectedClass(val)}
          style={styles.picker}
          dropdownIconColor="#007AFF"
        >
          <Picker.Item label="Select a class" value={null} color="#666" />
          {classes.map((c) => (
            <Picker.Item key={c.id} label={c.name} value={c.id} color="#000" />
          ))}
        </Picker>
      </View>

      {/* Calendar */}
      <Calendar
        onDayPress={(day) => setSelectedDate(day.dateString)}
        markedDates={{
          ...markedDates,
          [selectedDate]: {
            ...(markedDates[selectedDate] || {}),
            selected: true,
            selectedColor:
              markedDates[selectedDate]?.selectedColor || "#007AFF",
          },
        }}
        theme={{
          backgroundColor: "#ffffff",
          calendarBackground: "#ffffff",
          textSectionTitleColor: "#333",
          dayTextColor: "#000",
          monthTextColor: "#000",
          arrowColor: "#007AFF",
          todayTextColor: "#007AFF",
        }}
      />

      {/* Loading / Data Display */}
      {loading ? (
        <ActivityIndicator size="large" color="#007AFF" style={{ marginTop: 30 }} />
      ) : (
        <>
          {/* Summary */}
          <View style={styles.chartContainer}>
            <Text style={styles.chartTitle}>Summary</Text>
            {summary.present + summary.absent + summary.unknown > 0 ? (
              <>
                <BarChart
                  data={chartData}
                  width={Dimensions.get("window").width - 40}
                  height={220}
                  fromZero
                  yAxisLabel=""
                  yAxisSuffix=""
                  chartConfig={{
                    backgroundColor: "#fff",
                    backgroundGradientFrom: "#fff",
                    backgroundGradientTo: "#fff",
                    color: (opacity = 1) => `rgba(0,0,255,${opacity})`,
                    barPercentage: 0.5,
                  }}
                  style={{ borderRadius: 8 }}
                />
                <Text style={styles.summaryText}>
                  ✅ {summary.present} Present | ❌ {summary.absent} Absent | 🔵{" "}
                  {summary.unknown} Unknown
                </Text>
              </>
            ) : (
              <Text style={styles.emptyText}>No attendance data for this date.</Text>
            )}
          </View>

          {/* Attendance Table */}
          {records.length > 0 ? (
            <View style={{ marginTop: 10 }}>
              {records.map((item) => (
                <View key={item.id} style={styles.row}>
                  <Text style={styles.name}>{item.name}</Text>
                  <Text
                    style={[styles.status, { color: getStatusColor(item.status) }]}
                  >
                    {item.status}
                  </Text>
                </View>
              ))}
            </View>
          ) : (
            <Text style={styles.emptyText}>No student records yet.</Text>
          )}
        </>
      )}
    </ScrollView>
  );
}

// ---------- Styles ----------
const styles = StyleSheet.create({
  container: { flex: 1, padding: 20, backgroundColor: "#ffffff" },
  header: {
    fontSize: 22,
    fontWeight: "bold",
    marginBottom: 10,
    textAlign: "center",
    color: "#000",
  },
  pickerContainer: {
    borderWidth: 1,
    borderColor: "#ccc",
    borderRadius: 8,
    marginBottom: 15,
    backgroundColor: "white",
  },
  picker: { color: "#000" },
  chartContainer: { alignItems: "center", marginVertical: 15 },
  chartTitle: { fontSize: 16, fontWeight: "bold", marginBottom: 10, color: "#000" },
  summaryText: { marginTop: 10, fontWeight: "600", fontSize: 16, color: "#000" },
  row: {
    flexDirection: "row",
    justifyContent: "space-between",
    padding: 12,
    backgroundColor: "white",
    marginVertical: 4,
    borderRadius: 8,
  },
  name: { fontSize: 16, color: "#000" },
  status: { fontSize: 16, fontWeight: "bold" },
  emptyText: { textAlign: "center", marginTop: 20, color: "#666" },
});
