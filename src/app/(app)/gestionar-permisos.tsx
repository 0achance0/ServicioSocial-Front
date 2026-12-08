import { apiFetch } from "@/lib/api";
import { avisar } from "@/lib/adminUtil";
import { useEffect, useState } from "react";
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, Text, View } from "react-native";

type Matriz = Record<string, Record<string, Record<string, boolean>>>;
const ROL_NOMBRE: Record<string, string> = { ALUMNO: "Alumno", JEFE_OFICINA: "Jefe de Vinculación", JEFE_DEPA: "Jefe de departamento" };
const ACC_NOMBRE: Record<string, string> = { ver: "Ver", crear: "Crear", editar: "Editar", eliminar: "Eliminar" };

export default function GestionarPermisos() {
  const [roles, setRoles] = useState<string[]>([]);
  const [acciones, setAcciones] = useState<string[]>([]);
  const [modulos, setModulos] = useState<{ clave: string; nombre: string }[]>([]);
  const [matriz, setMatriz] = useState<Matriz>({});
  const [rol, setRol] = useState("");
  const [cargando, setCargando] = useState(true);
  const [guardando, setGuardando] = useState(false);

  useEffect(() => {
    apiFetch("/api/permisos")
      .then((r) => {
        setRoles(r.datos.roles); setAcciones(r.datos.acciones);
        setModulos(r.datos.modulos); setMatriz(r.datos.matriz);
        setRol(r.datos.roles[0]);
      })
      .catch((e: any) => avisar("Error", e.message || "No se pudieron cargar los permisos."))
      .finally(() => setCargando(false));
  }, []);

  const alternar = (mod: string, acc: string) =>
    setMatriz((m) => ({ ...m, [rol]: { ...m[rol], [mod]: { ...m[rol][mod], [acc]: !m[rol][mod][acc] } } }));

  const guardar = async () => {
    setGuardando(true);
    try {
      const r = await apiFetch("/api/permisos", { method: "PUT", body: JSON.stringify({ matriz }) });
      setMatriz(r.datos.matriz);
      avisar("Listo", r.mensaje || "Permisos actualizados.");
    } catch (e: any) {
      avisar("Error", e.message || "No se pudieron guardar los permisos.");
    } finally {
      setGuardando(false);
    }
  };

  if (cargando) return <ActivityIndicator size="large" color="#09134b" style={{ marginTop: 40 }} />;

  return (
    <ScrollView style={s.contenedor} contentContainerStyle={{ paddingBottom: 40 }}>
      <Text style={s.titulo}>Permisos por rol</Text>
      <Text style={s.nota}>
        La matriz solo puede restringir lo que cada rol ya tiene permitido por el sistema. El administrador siempre tiene acceso total.
        Los cambios aplican de inmediato (las opciones del menú se actualizan al volver a iniciar sesión).
      </Text>

      <View style={s.chips}>
        {roles.map((r) => (
          <Pressable key={r} onPress={() => setRol(r)} style={[s.chip, rol === r && s.chipOn]}>
            <Text style={[s.chipTxt, rol === r && { color: "#fff" }]}>{ROL_NOMBRE[r] || r}</Text>
          </Pressable>
        ))}
      </View>

      <View style={s.tabla}>
        <View style={[s.fila, s.cabecera]}>
          <Text style={[s.celdaMod, { color: "#fff", fontWeight: "700" }]}>Módulo</Text>
          {acciones.map((a) => <Text key={a} style={[s.celda, { color: "#fff", fontWeight: "700" }]}>{ACC_NOMBRE[a] || a}</Text>)}
        </View>
        {modulos.map((m) => (
          <View key={m.clave} style={s.fila}>
            <Text style={s.celdaMod}>{m.nombre}</Text>
            {acciones.map((a) => {
              const on = !!matriz[rol]?.[m.clave]?.[a];
              return (
                <Pressable key={a} style={s.celda} onPress={() => alternar(m.clave, a)}>
                  <View style={[s.caja, on && s.cajaOn]}>{on && <Text style={{ color: "#fff", fontSize: 12 }}>✓</Text>}</View>
                </Pressable>
              );
            })}
          </View>
        ))}
      </View>

      <Pressable style={[s.btn, guardando && { opacity: 0.6 }]} onPress={guardar} disabled={guardando}>
        {guardando ? <ActivityIndicator color="#fff" /> : <Text style={s.btnTxt}>Guardar cambios</Text>}
      </Pressable>
    </ScrollView>
  );
}

const s = StyleSheet.create({
  contenedor: { flex: 1, backgroundColor: "#f8fafc", padding: 16 },
  titulo: { fontSize: 22, fontWeight: "700", color: "#09134b" },
  nota: { color: "#64748b", marginVertical: 8 },
  chips: { flexDirection: "row", flexWrap: "wrap", gap: 6, marginBottom: 12 },
  chip: { paddingHorizontal: 12, paddingVertical: 7, borderRadius: 16, borderWidth: 1, borderColor: "#09134b" },
  chipOn: { backgroundColor: "#09134b" },
  chipTxt: { color: "#09134b" },
  tabla: { backgroundColor: "#fff", borderRadius: 10, overflow: "hidden" },
  fila: { flexDirection: "row", alignItems: "center", borderBottomWidth: 1, borderBottomColor: "#e2e8f0" },
  cabecera: { backgroundColor: "#09134b" },
  celdaMod: { flex: 2, padding: 10 },
  celda: { flex: 1, padding: 10, alignItems: "center" },
  caja: { width: 22, height: 22, borderRadius: 4, borderWidth: 1, borderColor: "#09134b", alignItems: "center", justifyContent: "center" },
  cajaOn: { backgroundColor: "#10b981", borderColor: "#10b981" },
  btn: { backgroundColor: "#10b981", padding: 12, borderRadius: 8, alignItems: "center", marginTop: 16 },
  btnTxt: { color: "#fff", fontWeight: "700" },
});
