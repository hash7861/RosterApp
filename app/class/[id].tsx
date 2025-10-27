import React, { useEffect, useState } from "react";
import {
  View,
  Text,
  TextInput,
  Button,
  FlatList,
  TouchableOpacity,
  Image,
  Modal,
  StyleSheet,
  Alert,
} from "react-native";
import * as ImagePicker from "expo-image-picker";
import { useLocalSearchParams } from "expo-router";
import db, { initDB } from "../../src/db";

export default function ClassDetailScreen() {
  const { id, name } = useLocalSearchParams<{ id: string; name: string }>();
  const [students, setStudents] = useState<
    { id: number; name: string; photo_uri?: string | null }[]
  >([]);
  const [newStudent, setNewStudent] = useState("");
  const [photoUri, setPhotoUri] = useState<string | null>(null);
  const [selectedPhoto, setSelectedPhoto] = useState<string | null>(null);

  // Load all students for this class
  const loadStudents = async () => {
    try {
      await initDB();
      const classId = Number(id);
      const result = await db?.getAllAsync<{ id: number; name: string; photo_uri?: string }>(
        "SELECT * FROM students WHERE class_id = ?",
        [classId]
      );
      setStudents(result || []);
    } catch (error) {
      console.error("❌ Error loading students:", error);
    }
  };

  // Add student (photo required)
  const addStudent = async () => {
    if (!newStudent.trim()) {
      Alert.alert("Missing name", "Please enter the student's name.");
      return;
    }
    if (!photoUri) {
      Alert.alert("Photo required", "Please take or choose a photo before adding a student.");
      return;
    }

    try {
      const classId = Number(id);
      await db?.runAsync(
        "INSERT INTO students (class_id, name, photo_uri) VALUES (?, ?, ?)",
        [classId, newStudent, photoUri]
      );
      setNewStudent("");
      setPhotoUri(null);
      await loadStudents();
    } catch (error) {
      console.error("❌ Error adding student:", error);
    }
  };

  // Delete student
  const deleteStudent = async (studentId: number) => {
    try {
      await db?.runAsync("DELETE FROM students WHERE id = ?", [studentId]);
      await loadStudents();
    } catch (error) {
      console.error("❌ Error deleting student:", error);
    }
  };

  // Take photo
  const takePhoto = async () => {
    const permission = await ImagePicker.requestCameraPermissionsAsync();
    if (!permission.granted) {
      Alert.alert("Permission needed", "Camera access is required to take photos.");
      return;
    }

    const result = await ImagePicker.launchCameraAsync({
      allowsEditing: true,
      aspect: [1, 1],
      quality: 0.8,
    });

    if (!result.canceled) {
      setPhotoUri(result.assets[0].uri);
    }
  };

  // Choose photo from gallery
  const chooseFromGallery = async () => {
    const permission = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!permission.granted) {
      Alert.alert("Permission needed", "Photo library access is required to choose photos.");
      return;
    }

    const result = await ImagePicker.launchImageLibraryAsync({
      allowsEditing: true,
      aspect: [1, 1],
      quality: 0.8,
    });

    if (!result.canceled) {
      setPhotoUri(result.assets[0].uri);
    }
  };

  // View student photo full-screen
  const viewPhoto = (uri: string | null) => {
    if (uri) setSelectedPhoto(uri);
  };

  useEffect(() => {
    loadStudents();
  }, []);

  return (
    <View style={styles.container}>
      <Text style={styles.title}>👩‍🏫 {name}</Text>

      <View style={styles.inputRow}>
        <TextInput
          style={styles.input}
          placeholder="Enter new student name"
          value={newStudent}
          onChangeText={setNewStudent}
        />
      </View>

      {/* 📷 Photo actions */}
      <View style={styles.photoRow}>
        {photoUri ? (
          <>
            <Image source={{ uri: photoUri }} style={styles.preview} />
            <Button title="Retake" onPress={takePhoto} />
          </>
        ) : (
          <>
            <Button title="Take Photo 📷" onPress={takePhoto} />
            <Button title="Choose from Gallery 🖼️" onPress={chooseFromGallery} />
          </>
        )}
      </View>

      <Button
        title="Add Student"
        onPress={addStudent}
        color={photoUri ? "#007AFF" : "#ccc"}
      />

      <FlatList
        data={students}
        keyExtractor={(item) => item.id.toString()}
        renderItem={({ item }) => (
          <View style={styles.row}>
            <TouchableOpacity onPress={() => viewPhoto(item.photo_uri || null)}>
              {item.photo_uri ? (
                <Image source={{ uri: item.photo_uri }} style={styles.avatar} />
              ) : (
                <View style={styles.placeholder}>
                  <Text>👤</Text>
                </View>
              )}
            </TouchableOpacity>

            <Text style={styles.item}>{item.name}</Text>

            <View style={styles.actions}>
              <TouchableOpacity onPress={() => viewPhoto(item.photo_uri || null)}>
                <Text style={styles.icon}>📷</Text>
              </TouchableOpacity>

              <TouchableOpacity onPress={() => deleteStudent(item.id)}>
                <Text style={styles.delete}>🗑️</Text>
              </TouchableOpacity>
            </View>
          </View>
        )}
        ListEmptyComponent={<Text>No students yet.</Text>}
      />

      {/* Fullscreen Photo Modal */}
      <Modal visible={!!selectedPhoto} transparent={true} animationType="fade">
        <View style={styles.modalContainer}>
          <TouchableOpacity
            style={styles.modalBackground}
            onPress={() => setSelectedPhoto(null)}
          >
            <Image source={{ uri: selectedPhoto! }} style={styles.fullImage} />
          </TouchableOpacity>
        </View>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, padding: 20, backgroundColor: "#f0f6fb" },
  title: { fontSize: 22, fontWeight: "bold", marginBottom: 15 },
  inputRow: { flexDirection: "row", marginBottom: 10, gap: 8 },
  input: {
    flex: 1,
    borderWidth: 1,
    borderColor: "#ccc",
    borderRadius: 8,
    padding: 10,
  },
  photoRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 15,
    gap: 8,
  },
  preview: { width: 80, height: 80, borderRadius: 8 },
  row: {
    flexDirection: "row",
    alignItems: "center",
    marginBottom: 10,
    backgroundColor: "#fff",
    padding: 8,
    borderRadius: 8,
    elevation: 1,
  },
  avatar: { width: 40, height: 40, borderRadius: 20, marginRight: 10 },
  placeholder: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: "#eee",
    justifyContent: "center",
    alignItems: "center",
    marginRight: 10,
  },
  item: { flex: 1, fontSize: 18 },
  actions: { flexDirection: "row", gap: 8 },
  icon: { fontSize: 20 },
  delete: { fontSize: 20, color: "red" },
  modalContainer: {
    flex: 1,
    backgroundColor: "rgba(0,0,0,0.9)",
    justifyContent: "center",
    alignItems: "center",
  },
  modalBackground: { width: "100%", height: "100%", justifyContent: "center" },
  fullImage: { width: "100%", height: "100%", resizeMode: "contain" },
});
