// app/(tabs)/attendance.tsx
import React, { useEffect, useRef, useState } from "react";
import {
  View,
  Text,
  StyleSheet,
  Button,
  Image,
  ActivityIndicator,
  Alert,
  ScrollView,
  Platform,
  ActionSheetIOS,
} from "react-native";
import { CameraView, useCameraPermissions } from "expo-camera";
import { Calendar } from "react-native-calendars";
import { Picker } from "@react-native-picker/picker";
import * as ImagePicker from "expo-image-picker";

// --- TensorFlow.js (React Native) ---
import * as tf from "@tensorflow/tfjs";
import "@tensorflow/tfjs-react-native";
import "@tensorflow/tfjs-backend-cpu";
import "@tensorflow/tfjs-backend-webgl";
import * as blazeface from "@tensorflow-models/blazeface";
import { bundleResourceIO, decodeJpeg } from "@tensorflow/tfjs-react-native";

// Prefer the non-legacy import in Expo SDK 51+
import * as FileSystem from "expo-file-system/legacy";

import db, { initDB } from "../../src/db";

// 🧠 Type definitions
interface ClassItem {
  id: number;
  name: string;
}
interface StudentItem {
  id: number;
  name: string;
  photo_uri: string | null;
}

export default function AttendanceScreen() {
  const [classes, setClasses] = useState<ClassItem[]>([]);
  const [selectedClass, setSelectedClass] = useState<number | null>(null);
  const [selectedDate, setSelectedDate] = useState<string>("");
  const [photoUri, setPhotoUri] = useState<string | null>(null);
  const [isProcessing, setIsProcessing] = useState(false);
  const [isDone, setIsDone] = useState(false);

  const [permission, requestPermission] = useCameraPermissions();
  const [cameraReady, setCameraReady] = useState(false);
  const cameraRef = useRef<CameraView | null>(null);
  const detectorRef = useRef<blazeface.BlazeFaceModel | null>(null);

  // 🧩 Initialize DB, TFJS backend, and BlazeFace
  useEffect(() => {
    let isMounted = true;

    (async () => {
      try {
        console.log("🔧 Initializing database and TensorFlow...");
        await initDB();

        const result = await db?.getAllAsync("SELECT * FROM classes");
        if (isMounted && result) setClasses(result as ClassItem[]);

        // Init TFJS
        await tf.ready();

        // ✅ Safely pick best available backend
        const availableBackends = Object.keys(tf.engine().registry); // ✅ works in all versions
        if (availableBackends.includes("rn-webgl")) {
          await tf.setBackend("rn-webgl");
          console.log("✅ Using rn-webgl backend");
        } else {
          await tf.setBackend("cpu");
          console.log("⚠️ Falling back to CPU backend");
        }

        console.log("📦 Loading local BlazeFace model...");
        const modelJson = require("../../assets/blazeface/model.json");
        const modelWeights = require("../../assets/blazeface/group1-shard1of1.bin");
        const detector = await blazeface.load({
          modelUrl: bundleResourceIO(modelJson, modelWeights),
        });

        if (isMounted) {
          detectorRef.current = detector;
          console.log("✅ Local BlazeFace model loaded successfully!");
        }
      } catch (err) {
        console.error("❌ Initialization error:", err);
        Alert.alert("Initialization Error", String(err));
      }
    })();

    return () => {
      isMounted = false;
    };
  }, []);

  // 📸 Take a new photo
  const takePicture = async () => {
    if (!selectedClass || !selectedDate)
      return Alert.alert("Missing Info", "Please select a class and date first.");

    if (!permission?.granted) {
      const { granted } = await requestPermission();
      if (!granted) return Alert.alert("Permission Denied", "Camera access is required.");
    }

    if (!cameraRef.current) return Alert.alert("Error", "Camera not ready yet.");

    const photo = await (cameraRef.current as any).takePictureAsync({
      quality: 0.7,
      base64: true,
    });
    if (photo?.uri) {
      setPhotoUri(photo.uri);
      await processAttendance(photo.uri);
    }
  };

  // 🖼️ Choose from gallery
  const pickFromGallery = async () => {
    if (!selectedClass || !selectedDate)
      return Alert.alert("Missing Info", "Please select a class and date first.");

    const { status } = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (status !== "granted")
      return Alert.alert("Permission Denied", "Gallery access is required.");

    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ImagePicker.MediaTypeOptions.Images,
      allowsEditing: true,
      aspect: [1, 1],
      quality: 0.7,
    });

    if (!result.canceled && result.assets.length > 0) {
      const uri = result.assets[0].uri;
      setPhotoUri(uri);
      await processAttendance(uri);
    }
  };

  // 📱 Photo options sheet
  const openPhotoOptions = () => {
    const options = ["Cancel", "Take New Photo 📸", "Choose from Gallery 🖼️"];
    if (Platform.OS === "ios") {
      ActionSheetIOS.showActionSheetWithOptions(
        { options, cancelButtonIndex: 0, userInterfaceStyle: "light" },
        (i) => {
          if (i === 1) takePicture();
          else if (i === 2) pickFromGallery();
        }
      );
    } else {
      Alert.alert("Select Option", "Choose how to update your photo", [
        { text: "Take New Photo 📸", onPress: takePicture },
        { text: "Choose from Gallery 🖼️", onPress: pickFromGallery },
        { text: "Cancel", style: "cancel" },
      ]);
    }
  };

  // 🧠 Convert URI → tensor (RGB)
  const uriToTensor = async (uri: string) => {
    // Read file as base64, convert to Uint8Array, decode to Tensor3D
    const imgB64 = await FileSystem.readAsStringAsync(uri, { encoding: "base64" });
    const imgBuffer = tf.util.encodeString(imgB64, "base64").buffer;
    const raw = new Uint8Array(imgBuffer);
    const imageTensor = decodeJpeg(raw); // shape: [h, w, 3], int32
    return imageTensor;
  };

  // 🧮 Core attendance pipeline (Detection only for now)
  const processAttendance = async (uri: string) => {
    if (!selectedClass || !selectedDate) {
      return Alert.alert("Missing Info", "Please select a class and date first.");
    }

    setIsProcessing(true);
    setIsDone(false);

    let inputTensor: any = null;

    try {
      const detector = detectorRef.current;
      if (!detector) throw new Error("BlazeFace not loaded");

      console.log("📸 Processing image:", uri);
      inputTensor = await uriToTensor(uri);

      // NOTE: estimateFaces expects a tf.Tensor3D or HTMLVideoElement/ImageData in web.
      const faces = await detector.estimateFaces(inputTensor, false);
      console.log(`✅ Detected ${faces.length} face(s)`);

      if (faces.length === 0) {
        await db!.runAsync(
          "INSERT OR REPLACE INTO attendance_photos (class_id, date, photo_uri) VALUES (?, ?, ?)",
          [selectedClass, selectedDate, uri]
        );
        Alert.alert("No Faces", "No faces detected in this image.");
        setIsDone(true);
        return;
      }

      // Pull class roster
      const students = (await db!.getAllAsync(
        "SELECT id, name, photo_uri FROM students WHERE class_id = ?",
        [selectedClass]
      )) as StudentItem[];

      if (!students.length) {
        await db!.runAsync(
          "INSERT OR REPLACE INTO attendance_photos (class_id, date, photo_uri) VALUES (?, ?, ?)",
          [selectedClass, selectedDate, uri]
        );
        Alert.alert("No Students", "This class has no enrolled students.");
        setIsDone(true);
        return;
      }

      // 🧩 Recognition is not available on-device (face-api.js is not RN-compatible).
      // For now: mark all as absent and record unknown count as the number of detected faces.
      const present: string[] = [];
      const unknownCount = faces.length;

      await db!.runAsync(
        "INSERT OR REPLACE INTO attendance_photos (class_id, date, photo_uri) VALUES (?, ?, ?)",
        [selectedClass, selectedDate, uri]
      );

      for (let s of students) {
        const status = present.includes(s.name) ? 1 : 0; // currently all absent
        await db!.runAsync(
          "INSERT OR REPLACE INTO attendance (student_id, class_id, date, status) VALUES (?, ?, ?, ?)",
          [s.id, selectedClass, selectedDate, status]
        );
      }

      Alert.alert(
        "✅ Attendance Saved",
        `${present.length} Present, ${students.length - present.length} Absent, ${unknownCount} Unknown`
      );
      setIsDone(true);
    } catch (err) {
      console.error("❌ Attendance processing failed:", err);
      Alert.alert("Error", "Could not process the photo properly.");
    } finally {
      if (inputTensor) tf.dispose(inputTensor);
      setIsProcessing(false);
    }
  };

  // 🖥️ Render
  return (
    <ScrollView contentContainerStyle={styles.container}>
      <Text style={styles.header}>📸 Take Attendance</Text>

      <View style={styles.pickerContainer}>
        <Picker
          selectedValue={selectedClass}
          onValueChange={(v) => setSelectedClass(v)}
          style={styles.picker}
          dropdownIconColor="#007AFF"
        >
          <Picker.Item label="Select a class" value={null} color="#666" />
          {classes.map((c) => (
            <Picker.Item key={c.id} label={c.name} value={c.id} color="#000" />
          ))}
        </Picker>
      </View>

      <Calendar
        onDayPress={(day) => setSelectedDate(day.dateString)}
        markedDates={{
          [selectedDate]: { selected: true, selectedColor: "#007AFF" },
        }}
        theme={{
          backgroundColor: "#f8f8f8",
          calendarBackground: "#f8f8f8",
          textSectionTitleColor: "#333",
          dayTextColor: "#000",
          monthTextColor: "#000",
          arrowColor: "#007AFF",
        }}
      />

      {!permission || !permission.granted ? (
        <Button title="Grant Camera Access" onPress={requestPermission} color="#007AFF" />
      ) : !photoUri ? (
        <>
          <CameraView
            style={styles.camera}
            facing="front"
            onCameraReady={() => setCameraReady(true)}
            {...({ ref: cameraRef } as any)}
          />
          <View style={styles.buttonRow}>
            <Button
              title="Take Photo 📸"
              onPress={takePicture}
              color="#007AFF"
              disabled={!cameraReady}
            />
            <View style={{ width: 10 }} />
            <Button title="Choose from Gallery 🖼️" onPress={pickFromGallery} color="#34A853" />
          </View>
        </>
      ) : (
        <View style={styles.imageContainer}>
          <Image source={{ uri: photoUri }} style={styles.image} />
          <Button title="Retake / Rechoose Photo" onPress={openPhotoOptions} color="#007AFF" />
        </View>
      )}

      {isProcessing && (
        <View style={styles.center}>
          <ActivityIndicator size="large" color="#007AFF" />
          <Text style={styles.processingText}>Analyzing photo...</Text>
        </View>
      )}
      {isDone && <Text style={styles.doneText}>✅ Attendance Saved</Text>}
    </ScrollView>
  );
}

// 🎨 Styles
const styles = StyleSheet.create({
  container: { flexGrow: 1, padding: 20, backgroundColor: "#fff" },
  header: {
    fontSize: 22,
    fontWeight: "bold",
    textAlign: "center",
    color: "#000",
    marginBottom: 10,
  },
  pickerContainer: {
    borderWidth: 1,
    borderColor: "#ccc",
    borderRadius: 8,
    backgroundColor: "white",
    marginBottom: 15,
  },
  picker: { color: "#000" },
  camera: { width: "100%", height: 350, borderRadius: 12, overflow: "hidden", marginBottom: 10 },
  buttonRow: { flexDirection: "row", justifyContent: "center", marginVertical: 10 },
  imageContainer: { alignItems: "center", marginVertical: 15 },
  image: { width: 250, height: 250, borderRadius: 8 },
  center: { alignItems: "center", marginVertical: 10 },
  processingText: { marginTop: 10, fontSize: 16, color: "#007AFF" },
  doneText: {
    textAlign: "center",
    marginTop: 20,
    fontSize: 18,
    color: "green",
    fontWeight: "bold",
  },
});
