import { apiFetch } from "@/lib/api";
import { fechaHora } from "@/lib/adminUtil";
import { useEffect, useState } from "react";
import { StyleSheet, Text, View } from "react-native";

type Aviso = { id: number; fecha: string; titulo: string; mensaje: string };

// Avisos de incidencias atendidas por el administrador. Úselo en el inicio de cualquier rol: <Avisos />
export default function Avisos() {
  const [avisos, setAvisos] = useState<Aviso[]>([]);

  useEffect(() => {
    apiFetch("/api/avisos/mios").then((r) => setAvisos(r.datos || [])).catch(() => {});
  }, []);

  if (avisos.length === 0) return null;
  return (
    <View style={{ marginVertical: 8 }}>
      {avisos.slice(0, 3).map((a) => (
        <View key={a.id} style={s.aviso}>
          <Text style={s.titulo}>{a.titulo}</Text>
          {a.mensaje ? <Text style={s.texto}>{a.mensaje}</Text> : null}
          <Text style={s.fecha}>{fechaHora(a.fecha)}</Text>
        </View>
      ))}
    </View>
  );
}

const s = StyleSheet.create({
  aviso: { backgroundColor: "#eff6ff", borderLeftWidth: 4, borderLeftColor: "#09134b", borderRadius: 8, padding: 12, marginBottom: 8 },
  titulo: { fontWeight: "700", color: "#09134b" },
  texto: { color: "#334155", marginTop: 2 },
  fecha: { color: "#64748b", fontSize: 11, marginTop: 4 },
});
