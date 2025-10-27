import React, { useEffect, useState } from "react";
import {
  View,
  Text,
  TextInput,
  StyleSheet,
  FlatList,
  TouchableOpacity,
} from "react-native";
import { LinearGradient } from "expo-linear-gradient";
import { Link } from "expo-router";
import db, { initDB } from "../../src/db";

export default function ClassListScreen() {
  const [classes, setClasses] = useState<{ id: number; name: string }[]>([]);
  const [newClass, setNewClass] = useState("");

  // ✅ Load classes from DB
  const loadClasses = async () => {
    try {
      await initDB();
      if (!db) return;
      const result = await db.getAllAsync<{ id: number; name: string }>(
        "SELECT * FROM classes"
      );
      setClasses(result);
    } catch (error) {
      console.error("❌ Error loading classes:", error);
    }
  };

  // ✅ Add new class
  const addClass = async () => {
    if (!newClass.trim()) return;
    try {
      await db?.runAsync("INSERT INTO classes (name) VALUES (?)", [newClass]);
      setNewClass("");
      await loadClasses();
    } catch (error) {
      console.error("❌ Error adding class:", error);
    }
  };

  useEffect(() => {
    loadClasses();
  }, []);

  return (
    <LinearGradient
      colors={["#5B2CFF", "#4E8CFF"]}
      start={{ x: 0, y: 0 }}
      end={{ x: 1, y: 1 }}
      style={styles.background}
    >
      <View style={styles.overlay}>
        <Text style={styles.title}>📚 My Courses</Text>

        {/* Input + Add Button */}
        <View style={styles.inputRow}>
          <TextInput
            style={styles.input}
            placeholder="Enter new course name"
            placeholderTextColor="#bbb"
            value={newClass}
            onChangeText={setNewClass}
          />
          <TouchableOpacity style={styles.addButton} onPress={addClass}>
            <LinearGradient
              colors={["#FF416C", "#FF4B2B"]}
              start={{ x: 0, y: 0 }}
              end={{ x: 1, y: 0 }}
              style={styles.addButtonGradient}
            >
              <Text style={styles.addButtonText}>Add</Text>
            </LinearGradient>
          </TouchableOpacity>
        </View>

        {/* Class List */}
        <FlatList
          data={classes}
          keyExtractor={(item) => item.id.toString()}
          renderItem={({ item }) => (
            <Link
              href={{
                pathname: "/class/[id]",
                params: { id: item.id, name: item.name },
              }}
              asChild
            >
              <TouchableOpacity style={styles.classItem}>
                <Text style={styles.itemText}>➡️ {item.name}</Text>
              </TouchableOpacity>
            </Link>
          )}
          ListEmptyComponent={
            <Text style={styles.emptyText}>No classes yet.</Text>
          }
        />
      </View>
    </LinearGradient>
  );
}

const styles = StyleSheet.create({
  background: {
    flex: 1,
  },
  overlay: {
    flex: 1,
    padding: 20,
  },
  title: {
    fontSize: 26,
    fontWeight: "bold",
    color: "#fff",
    marginBottom: 20,
    textAlign: "center",
  },
  inputRow: {
    flexDirection: "row",
    alignItems: "center",
    marginBottom: 20,
    gap: 8,
  },
  input: {
    flex: 1,
    backgroundColor: "rgba(255,255,255,0.15)",
    borderRadius: 10,
    padding: 12,
    color: "#fff",
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.3)",
  },
  addButton: {
    borderRadius: 10,
    overflow: "hidden",
  },
  addButtonGradient: {
    paddingVertical: 12,
    paddingHorizontal: 20,
    borderRadius: 10,
  },
  addButtonText: {
    color: "#fff",
    fontWeight: "600",
    fontSize: 16,
    textAlign: "center",
  },
  classItem: {
    padding: 15,
    backgroundColor: "rgba(255,255,255,0.9)",
    borderRadius: 10,
    marginBottom: 10,
  },
  itemText: {
    fontSize: 18,
    color: "#333",
  },
  emptyText: {
    textAlign: "center",
    color: "#f0f0f0",
    fontSize: 16,
    marginTop: 20,
  },
});
