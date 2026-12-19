// Custom entry: install the dev-noise filter BEFORE react-dom initializes
// (react-dom captures console.error at module-init time), then hand off to
// the standard Expo Router entry.
import './src/polyfills/silence-dev-noise';
import 'expo-router/entry';
