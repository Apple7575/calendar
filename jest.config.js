module.exports = {
  preset: "jest-expo",
  testMatch: ["**/__tests__/**/*.test.ts", "**/__tests__/**/*.test.tsx"], // .tsx도 돈다(숨은 테스트가 없게, Paul 11/8)
  testPathIgnorePatterns:["/node_modules/","[/\\\\]\\.expo[/\\\\]"],
  modulePathIgnorePatterns:["[/\\\\]\\.expo[/\\\\]"],
  transformIgnorePatterns: [
    "node_modules/(?!((jest-)?react-native|@react-native(-community)?)|expo(nent)?|@expo(nent)?/.*|@expo-google-fonts/.*|react-navigation|@react-navigation/.*|@sentry/react-native|native-base|react-native-svg|@supabase/.*)",
  ],
};
