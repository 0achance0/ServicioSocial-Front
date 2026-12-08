import { AuthProvider } from "@/context/AuthContext";
import {
  NotoSerif_400Regular,
  NotoSerif_700Bold,
  useFonts,
} from "@expo-google-fonts/noto-serif";
import { Slot } from "expo-router";
import * as SplashScreen from "expo-splash-screen";
import { useEffect } from "react";

SplashScreen.preventAutoHideAsync();

export default function RootLayout() {
  const [loaded] = useFonts({
    NotoSerif_400Regular,
    NotoSerif_700Bold,
  });

  useEffect(() => {
    if (loaded) SplashScreen.hideAsync();
  }, [loaded]);

  if (!loaded) return null;

  return (
    <AuthProvider>
      <Slot />
    </AuthProvider>
  );
}
