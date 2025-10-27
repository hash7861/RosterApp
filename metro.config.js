// This file was made because Metro cannot bundle binary file in assets for BlazeFace model
const { getDefaultConfig } = require("expo/metro-config");

const config = getDefaultConfig(__dirname);

// Allow Metro to handle custom file types (like .bin)
config.resolver.assetExts.push("bin", "json");

module.exports = config;
