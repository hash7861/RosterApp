import React from "react";
import { Image, Pressable, StyleSheet, View } from "react-native";
import { LinearGradient } from "expo-linear-gradient";
import { ThemedText } from "@/components/themed-text";
import { useRouter } from "expo-router";

export default function HomeScreen() {
  const router = useRouter();

  return (
    <LinearGradient
      colors={["#5B2CFF", "#4E8CFF"]} // purple → blue gradient
      style={styles.background}
    >
      <View style={styles.container}>
        {/* 🔹 App Logo */}
        <Image
          source={require("@/assets/images/Logo.png")}
          style={styles.logo}
          resizeMode="contain"
        />

        {/* 🔹 Title */}
        <View style={styles.titleContainer}>
          <ThemedText type="title" style={styles.title}>
            Welcome to{" "}
            <ThemedText type="title" style={styles.highlight}>
              RosterVision
            </ThemedText>{" "}
            👋
          </ThemedText>
        </View>

        {/* 🔹 Subtitle */}
        <ThemedText style={styles.subtitle}>
          Where attendance meets efficiency — a smarter, seamless way to manage
          your classroom.
        </ThemedText>

        {/* 🔹 Quote */}
        <ThemedText style={styles.quote}>
          “Because every presence deserves to be noticed.”
        </ThemedText>

        {/* 🔹 Button */}
        <Pressable
          style={({ pressed }) => [
            styles.button,
            pressed && { opacity: 0.8, transform: [{ scale: 0.98 }] },
          ]}
          onPress={() => router.push("/(tabs)/classes")}
        >
          <LinearGradient
            colors={["#FF416C", "#FF4B2B"]} // red → orange gradient
            start={{ x: 0, y: 0 }}
            end={{ x: 1, y: 0 }}
            style={styles.buttonGradient}
          >
            <ThemedText type="defaultSemiBold" style={styles.buttonText}>
              Get Started →
            </ThemedText>
          </LinearGradient>
        </Pressable>
      </View>
    </LinearGradient>
  );
}

const styles = StyleSheet.create({
  background: {
    flex: 1,
  },
  container: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
    padding: 25,
  },
  logo: {
    height: 180,
    width: 180,
    marginBottom: 30,
  },
  titleContainer: {
    flexDirection: "row",
    alignItems: "center",
    marginBottom: 10,
  },
  title: {
    fontWeight: "bold",
    fontSize: 26,
    textAlign: "center",
    color: "#fff",
  },
  highlight: {
    color: "#FFD700", // gold accent for emphasis
  },
  subtitle: {
    textAlign: "center",
    fontSize: 16,
    color: "#E5E5E5",
    marginVertical: 10,
    lineHeight: 22,
    paddingHorizontal: 15,
  },
  quote: {
    textAlign: "center",
    fontStyle: "italic",
    color: "#dcdcdc",
    marginTop: 15,
  },
  button: {
    marginTop: 35,
    borderRadius: 10,
    overflow: "hidden",
    shadowColor: "#000",
    shadowOpacity: 0.25,
    shadowOffset: { width: 0, height: 4 },
    shadowRadius: 6,
    elevation: 5,
  },
  buttonGradient: {
    paddingVertical: 14,
    paddingHorizontal: 36,
    borderRadius: 10,
  },
  buttonText: {
    color: "#fff",
    fontSize: 16,
    textAlign: "center",
  },
});
