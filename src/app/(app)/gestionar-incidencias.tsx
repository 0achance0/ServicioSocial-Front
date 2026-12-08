import { apiFetch } from "@/lib/api";
import { avisar, fechaHora } from "@/lib/adminUtil";
import * as DocumentPicker from "expo-document-picker";
import { useEffect, useState } from "react";
import {
  ActivityIndicator, Platform, Pressable, ScrollView, StyleSheet, Text, TextInput, View,
} from "react-native";

const TIPOS: Record<string, string> = {
  DESBLOQUEAR_CUENTA: "Desbloquear cuenta",
  RESTABLECER_ACCESO: "Restablecer acceso",
  REABRIR_ENTREGA: "Reabrir entrega",
  CORREGIR_DATO: "Corregir dato",
};
const CAMPOS: Record<string, string> = {
  nombre: "Nombre", apellido_uno: "Primer apellido", apellido_dos: "Segundo apellido",
  carrera: "Carrera", genero: "Género (Mujer/Hombre/Otro)", semestre: "Semestre", telefono: "Teléfono",
};

type Cuenta = {
  usuario: string; rol: string; estatus: string;
  alumno: any | null;
  documentos: { numero_documento: number; nombre_documento: string; estatus: string }[];
};

export default function GestionarIncidencias() {
  const [tipo, setTipo] = useState("DESBLOQUEAR_CUENTA");
  const [usuario, setUsuario] = useState("");
  const [cuenta, setCuenta] = useState<Cuenta | null>(null);
  const [numeroDocumento, setNumeroDocumento] = useState<number | null>(null);
  const [campo, setCampo] = useState("nombre");
  const [valor, setValor] = useState("");
  const [motivo, setMotivo] = useState("");
  const [evidencia, setEvidencia] = useState<DocumentPicker.DocumentPickerAsset | null>(null);
  const [buscando, setBuscando] = useState(false);
  const [enviando, setEnviando] = useState(false);
  const [recientes, setRecientes] = useState<any[]>([]);

  const cargarRecientes = () =>
    apiFetch("/api/incidencias").then((r) => setRecientes(r.datos || [])).catch(() => {});
  useEffect(() => { cargarRecientes(); }, []);

  const buscar = async () => {
    if (!usuario.trim()) return;
    setBuscando(true);
    setCuenta(null);
    setNumeroDocumento(null);
    try {
      const r = await apiFetch(`/api/incidencias/buscar/${encodeURIComponent(usuario.trim())}`);
      setCuenta(r.datos);
    } catch (e: any) {
      avisar("Error", e.message || "No se encontró el usuario.");
    } finally {
      setBuscando(false);
    }
  };

  const elegirEvidencia = async () => {
    const r = await DocumentPicker.getDocumentAsync({ type: ["application/pdf", "image/jpeg", "image/png"] });
    if (!r.canceled) setEvidencia(r.assets[0]);
  };

  const registrar = async () => {
    if (!cuenta) return avisar("Falta información", "Busque primero al usuario afectado.");
    if (motivo.trim().length < 10) return avisar("Falta información", "Escriba el motivo (mínimo 10 caracteres).");
    if (tipo === "REABRIR_ENTREGA" && !numeroDocumento) return avisar("Falta información", "Elija el documento a reabrir.");
    if (tipo === "CORREGIR_DATO" && !cuenta.alumno) return avisar("Falta información", "Solo se corrigen datos de alumnos.");

    const f = new FormData();
    f.append("tipo", tipo);
    f.append("usuario", cuenta.usuario);
    f.append("motivo", motivo.trim());
    if (tipo === "REABRIR_ENTREGA") f.append("numeroDocumento", String(numeroDocumento));
    if (tipo === "CORREGIR_DATO") { f.append("campo", campo); f.append("valor", valor); }
    if (evidencia) {
      if (Platform.OS === "web") {
        const blob = await (await fetch(evidencia.uri)).blob();
        f.append("archivo", blob, evidencia.name);
      } else {
        f.append("archivo", { uri: evidencia.uri, name: evidencia.name, type: evidencia.mimeType || "application/octet-stream" } as any);
      }
    }

    setEnviando(true);
    try {
      const r = await apiFetch("/api/incidencias", { method: "POST", body: f });
      avisar("Listo", r.mensaje || "Incidencia atendida.");
      setMotivo(""); setValor(""); setEvidencia(null); setCuenta(null); setUsuario("");
      cargarRecientes();
    } catch (e: any) {
      avisar("Error", e.message || "No se pudo registrar la incidencia.");
    } finally {
      setEnviando(false);
    }
  };

  return (
    <ScrollView style={s.contenedor} contentContainerStyle={{ paddingBottom: 40 }}>
      <Text style={s.titulo}>Incidencias</Text>
      <Text style={s.nota}>Cada incidencia queda en la bitácora y el usuario verá un aviso en su inicio.</Text>

      <View style={s.panel}>
        <Text style={s.label}>Tipo de incidencia</Text>
        <View style={s.chips}>
          {Object.entries(TIPOS).map(([k, v]) => (
            <Pressable key={k} onPress={() => setTipo(k)} style={[s.chip, tipo === k && s.chipOn]}>
              <Text style={[s.chipTxt, tipo === k && { color: "#fff" }]}>{v}</Text>
            </Pressable>
          ))}
        </View>

        <Text style={s.label}>Usuario afectado (número de control o usuario)</Text>
        <View style={s.fila}>
          <TextInput style={[s.input, { flex: 1 }]} value={usuario} onChangeText={setUsuario} autoCapitalize="none" placeholder="Ej. 23170330" />
          <Pressable style={s.btn} onPress={buscar}>
            {buscando ? <ActivityIndicator color="#fff" /> : <Text style={s.btnTxt}>Buscar</Text>}
          </Pressable>
        </View>

        {cuenta && (
          <View style={s.encontrado}>
            <Text style={{ fontWeight: "700" }}>
              {cuenta.usuario} · {cuenta.rol} · {cuenta.estatus}
            </Text>
            {cuenta.alumno && (
              <Text style={s.nota}>
                {cuenta.alumno.nombre} {cuenta.alumno.apellido_uno} {cuenta.alumno.apellido_dos || ""} — {cuenta.alumno.carrera}
              </Text>
            )}
          </View>
        )}

        {cuenta && tipo === "REABRIR_ENTREGA" && (
          <>
            <Text style={s.label}>Documento a reabrir</Text>
            {cuenta.documentos.filter((d) => d.estatus !== "DENEGADO").length === 0 && (
              <Text style={s.nota}>El alumno no tiene documentos que se puedan reabrir.</Text>
            )}
            {cuenta.documentos.filter((d) => d.estatus !== "DENEGADO").map((d) => (
              <Pressable key={d.numero_documento} onPress={() => setNumeroDocumento(d.numero_documento)}
                style={[s.opcion, numeroDocumento === d.numero_documento && s.opcionOn]}>
                <Text>{d.nombre_documento} — {d.estatus} (#{d.numero_documento})</Text>
              </Pressable>
            ))}
            <Text style={s.nota}>Si el periodo ya cerró, amplíe la prórroga desde el catálogo de periodos.</Text>
          </>
        )}

        {cuenta && tipo === "CORREGIR_DATO" && (
          <>
            <Text style={s.label}>Dato a corregir</Text>
            <View style={s.chips}>
              {Object.entries(CAMPOS).map(([k, v]) => (
                <Pressable key={k} onPress={() => setCampo(k)} style={[s.chip, campo === k && s.chipOn]}>
                  <Text style={[s.chipTxt, campo === k && { color: "#fff" }]}>{v}</Text>
                </Pressable>
              ))}
            </View>
            <TextInput style={s.input} value={valor} onChangeText={setValor} placeholder="Valor correcto" />
          </>
        )}

        {tipo === "RESTABLECER_ACCESO" && (
          <Text style={s.nota}>La contraseña quedará igual al número de usuario (como al darlo de alta).</Text>
        )}

        <Text style={s.label}>Motivo (10 a 250 caracteres)</Text>
        <TextInput style={[s.input, { height: 80 }]} multiline value={motivo} onChangeText={setMotivo} maxLength={250} />

        <Text style={s.label}>Evidencia (opcional, PDF/JPG/PNG)</Text>
        <View style={s.fila}>
          <Pressable style={[s.btn, s.btnClaro]} onPress={elegirEvidencia}>
            <Text style={[s.btnTxt, { color: "#09134b" }]}>{evidencia ? evidencia.name : "Adjuntar archivo"}</Text>
          </Pressable>
          {evidencia && <Pressable onPress={() => setEvidencia(null)}><Text style={{ color: "#ef4444" }}>Quitar</Text></Pressable>}
        </View>

        <Pressable style={[s.btn, { backgroundColor: "#10b981", marginTop: 14 }, enviando && { opacity: 0.6 }]} onPress={registrar} disabled={enviando}>
          {enviando ? <ActivityIndicator color="#fff" /> : <Text style={s.btnTxt}>Registrar y aplicar</Text>}
        </Pressable>
      </View>

      <Text style={s.subtitulo}>Atendidas recientemente</Text>
      {recientes.length === 0 && <Text style={s.nota}>Aún no hay incidencias.</Text>}
      {recientes.map((i) => (
        <View key={i.id} style={s.tarjeta}>
          <Text style={{ fontWeight: "700", color: "#09134b" }}>{i.tipo_nombre}</Text>
          <Text style={s.nota}>{fechaHora(i.fecha)} · atendió {i.atendio}</Text>
          {i.afectado && <Text>Afectado: {i.afectado}</Text>}
          {i.accion && <Text>{i.accion}</Text>}
          {i.motivo && <Text style={s.nota}>Motivo: {i.motivo}</Text>}
        </View>
      ))}
    </ScrollView>
  );
}

const s = StyleSheet.create({
  contenedor: { flex: 1, backgroundColor: "#f8fafc", padding: 16 },
  titulo: { fontSize: 22, fontWeight: "700", color: "#09134b" },
  subtitulo: { fontSize: 17, fontWeight: "700", color: "#09134b", marginTop: 20, marginBottom: 8 },
  nota: { color: "#64748b", marginVertical: 4 },
  panel: { backgroundColor: "#fff", borderRadius: 10, padding: 14, marginTop: 10 },
  label: { fontWeight: "600", marginTop: 12, marginBottom: 6, color: "#334155" },
  fila: { flexDirection: "row", gap: 8, alignItems: "center" },
  chips: { flexDirection: "row", flexWrap: "wrap", gap: 6 },
  chip: { paddingHorizontal: 10, paddingVertical: 6, borderRadius: 16, borderWidth: 1, borderColor: "#09134b" },
  chipOn: { backgroundColor: "#09134b" },
  chipTxt: { color: "#09134b", fontSize: 12 },
  input: { borderWidth: 1, borderColor: "#cbd5e1", borderRadius: 8, padding: 9, backgroundColor: "#fff" },
  btn: { backgroundColor: "#09134b", paddingHorizontal: 14, paddingVertical: 10, borderRadius: 8, alignItems: "center" },
  btnClaro: { backgroundColor: "#e2e8f0" },
  btnTxt: { color: "#fff", fontWeight: "600" },
  encontrado: { backgroundColor: "#f1f5f9", borderRadius: 8, padding: 10, marginTop: 10 },
  opcion: { borderWidth: 1, borderColor: "#cbd5e1", borderRadius: 8, padding: 9, marginBottom: 6 },
  opcionOn: { borderColor: "#10b981", backgroundColor: "#ecfdf5" },
  tarjeta: { backgroundColor: "#fff", borderRadius: 10, padding: 12, marginBottom: 8, borderLeftWidth: 4, borderLeftColor: "#10b981" },
});
