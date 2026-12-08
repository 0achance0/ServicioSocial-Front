import { StyleSheet, Text, View } from "react-native";

export default function Inicio() {
  return (
    <View style={{ flex: 1, padding: 24 }}>
      <Text style={styles.titulo}>Inicio</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  titulo: { fontFamily: "NotoSerif_700Bold", fontSize: 24, marginBottom: 16 },
});
