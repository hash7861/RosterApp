import * as SQLite from "expo-sqlite";
import { Platform } from "react-native";

let db: SQLite.SQLiteDatabase | null = null;

if (Platform.OS !== "web") {
  // ✅ Using the modern synchronous API from expo-sqlite v16+
  db = SQLite.openDatabaseSync("attendance.db");
}

export const initDB = async () => {
  if (!db) return;

  try {
    // 🧠 Step 1: Check if "attendance" table has "class_id" column
    const columns = await db.getAllAsync("PRAGMA table_info(attendance);");
    const hasClassId = columns.some((col: any) => col.name === "class_id");

    if (!hasClassId) {
      console.log("⚙️ Updating 'attendance' table schema (adding class_id)...");
      await db.execAsync(`DROP TABLE IF EXISTS attendance;`);
    }
  } catch (err) {
    console.warn("⚠️ Could not inspect 'attendance' table:", err);
  }

  // 🧩 Step 2: Create all tables (or recreate missing ones)
  await db.execAsync(`
    CREATE TABLE IF NOT EXISTS classes (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS students (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      class_id INTEGER,
      name TEXT NOT NULL,
      photo_uri TEXT,
      FOREIGN KEY(class_id) REFERENCES classes(id)
    );

    CREATE TABLE IF NOT EXISTS attendance (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      student_id INTEGER,
      class_id INTEGER,
      date TEXT NOT NULL,
      status INTEGER,
      FOREIGN KEY(student_id) REFERENCES students(id),
      FOREIGN KEY(class_id) REFERENCES classes(id)
    );

    CREATE TABLE IF NOT EXISTS attendance_photos (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      class_id INTEGER,
      date TEXT NOT NULL,
      photo_uri TEXT,
      FOREIGN KEY(class_id) REFERENCES classes(id)
    );
  `);

  console.log("✅ Tables initialized successfully");
};

export default db;
