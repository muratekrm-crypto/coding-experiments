/**
 * react-native-svg attaches RN responder props to DOM elements on web, and
 * react-dom's dev build warns about each one ("Unknown event handler
 * property"). It's known upstream noise — filter it in dev on web so real
 * errors stand out. No react-native imports here: this module must run
 * before the RN/react-dom module graph initializes.
 */
declare const __DEV__: boolean | undefined;

const isWeb = typeof document !== 'undefined';
const isDev = typeof __DEV__ === 'undefined' || __DEV__;

if (isWeb && isDev) {
  const original = console.error.bind(console);
  console.error = (...args: unknown[]) => {
    if (typeof args[0] === 'string' && args[0].includes('Unknown event handler property')) return;
    original(...args);
  };
}

export {};
