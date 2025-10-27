import { Stack } from "expo-router";
import { useEffect } from "react";
import { initDB } from "../src/db";

export default function Layout() {
  useEffect(() => {
    initDB(); // Create tables once when app starts
  }, []);

  return <Stack />;
}
