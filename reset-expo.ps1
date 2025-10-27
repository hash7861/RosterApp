# ===============================
# 🚀 Expo Project Full Reset Script
# ===============================
# Run this file from your project root (where package.json is located)
# Example:
#   PS> ./reset-expo.ps1
# or right-click → “Run with PowerShell”

Write-Host "🧹 Cleaning up broken modules..." -ForegroundColor Cyan
Get-ChildItem node_modules -Recurse -Force | Remove-Item -Force -Recurse -ErrorAction SilentlyContinue
Remove-Item -Force package-lock.json -ErrorAction SilentlyContinue
npm cache clean --force | Out-Null

Write-Host "📦 Reinstalling core Expo + React packages..." -ForegroundColor Yellow
npx expo install react react-dom react-native expo expo-router

Write-Host "🧠 Adding missing type definitions..." -ForegroundColor Yellow
npm install --save-dev @types/react @types/react-native @types/node

Write-Host "📱 Reinstalling Expo libraries..." -ForegroundColor Yellow
npx expo install expo-camera react-native-calendars @react-native-picker/picker

Write-Host "🧩 Reinstalling optional AI/ML dependencies..." -ForegroundColor Yellow
npm install @tensorflow/tfjs @tensorflow/tfjs-react-native @vladmandic/face-api --legacy-peer-deps

Write-Host "🧼 Final cleanup..." -ForegroundColor Yellow
npm audit fix --force | Out-Null

Write-Host "✅ All dependencies reinstalled successfully!" -ForegroundColor Green
Write-Host "💡 You can now start your project with:" -ForegroundColor Magenta
Write-Host "   npx expo start -c"
