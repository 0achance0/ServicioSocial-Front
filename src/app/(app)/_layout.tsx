import { Sidebar } from "@/components/ui/Sidebar";
import { useAuth } from "@/context/AuthContext";
import { Redirect, Slot } from "expo-router";
import { ActivityIndicator, View } from "react-native";

export default function AppLayout() {
  const { user, cargando } = useAuth();

  if (cargando) {
    return (
      <View style={{ flex: 1, justifyContent: "center", alignItems: "center" }}>
        <ActivityIndicator />
      </View>
    );
  }
  if (!user) return <Redirect href="/login" />;

  return (
    <View style={{ flex: 1, flexDirection: "row" }}>
      <Sidebar />
      <View style={{ flex: 1, backgroundColor: "#f8fafc" }}>
        <Slot />
      </View>
    </View>
  );
}
