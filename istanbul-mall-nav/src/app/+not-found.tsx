import { Redirect } from 'expo-router';

/** Any unknown URL (deep-link typo, hosted-preview base path) lands on home. */
export default function NotFound() {
  return <Redirect href="/" />;
}
