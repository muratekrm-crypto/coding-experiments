import { DMSerifDisplay_400Regular, useFonts } from '@expo-google-fonts/dm-serif-display';
import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { GestureHandlerRootView } from 'react-native-gesture-handler';

import { Palette } from '@/constants/theme';
import { PlannerProvider } from '@/store/planner';

export default function RootLayout() {
  const [fontsLoaded, fontError] = useFonts({ DMSerifDisplay_400Regular });
  if (!fontsLoaded && !fontError) return null;

  return (
    <GestureHandlerRootView style={{ flex: 1 }}>
      <PlannerProvider>
        <StatusBar style="dark" />
        <Stack
          screenOptions={{
            headerShown: false,
            contentStyle: { backgroundColor: Palette.bg },
          }}
        >
          <Stack.Screen name="index" />
          <Stack.Screen name="mall/[mallId]/index" />
          <Stack.Screen
            name="mall/[mallId]/picker"
            options={{ presentation: 'modal', animation: 'slide_from_bottom' }}
          />
          <Stack.Screen name="mall/[mallId]/route" />
        </Stack>
      </PlannerProvider>
    </GestureHandlerRootView>
  );
}
