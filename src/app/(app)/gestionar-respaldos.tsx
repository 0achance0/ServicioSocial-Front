import { apiFetch } from "@/lib/api";
import { avisar, descargarProtegido, fechaHora } from "@/lib/adminUtil";
import { useEffect, useState } from "react";
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from "react-native";

type Respaldo = { nombre: string; tipo: string; tamano: number; fecha: string };
type Prog = { activa: boolean; frecuencia: string; hora: string; diaSemana: number; diaMes: number; tipo: string };

const TIPOS = [["BD", "Base de datos"], ["ARCHIVOS", "Archivos"], ["COMPLETO", "Completo"]];
const FRECUENCIAS = [["DIARIA", "Diaria"], ["SEMANAL", "Semanal"], ["MENSUAL", "Mensual"]];
const DIAS = ["Dom", "Lun", "Mar", "Mié", "Jue", "Vie", "Sáb"];

const tamano = (b: number) => (b > 1048576 ? `${(b / 1048576).toFixed(1)} MB` : `${Math.max(1, Math.round(b / 1024))} KB`);

export default function GestionarRespaldos() {
  const [carpeta, setCarpeta] = useState("");
  const [respaldos, setRespaldos] = useState<Respaldo[]>([]);
  const [prog, setProg] = useState<Prog | null>(null);
  const [tipoAhora, setTipoAhora] = useState("COMPLETO");
  const [generando, setGenerando] = useState(false);
  const [guardando, setGuardando] = useState(false);
  const [cargando, setCargando] = useState(true);

  const cargar = async () => {
    try {
      const r = await apiFetch("/api/respaldos");
      setCarpeta(r.datos.carpeta);
      setRespaldos(r.datos.respaldos);
      setProg(r.datos.programacion);
    } catch (e: any) {
      avisar("Error", e.message || "No se pudo consultar los respaldos.");
    } finally {
      setCargando(false);
    }
  };
  useEffect(() => { cargar(); }, []);

  const generar = async () => {
    setGenerando(true);
    try {
      const r = await apiFetch("/api/respaldos", { method: "POST", body: JSON.stringify({ tipo: tipoAhora }) });
      avisar("Listo", r.mensaje || "Respaldo generado.");
      cargar();
    } catch (e: any) {
      avisar("Error", e.message || "No se pudo generar el respaldo.");
    } finally {
      setGenerando(false);
    }
  };

  const guardarProg = async () => {
    if (!prog) return;
    setGuardando(true);
    try {
      const r = await apiFetch("/api/respaldos/programacion", { method: "PUT", body: JSON.stringify(prog) });
      avisar("Listo", r.mensaje || "Programación guardada.");
    } catch (e: any) {
      avisar("Error", e.message || "No se pudo guardar la programación.");
    } finally {
      setGuardando(false);
    }
  };

  const descargar = async (nombre: string) => {
    try { await descargarProtegido(`/api/respaldos/${encodeURIComponent(nombre)}/descargar`, nombre); }
    catch (e: any) { avisar("Error", e.message || "No se pudo descargar."); }
  };

  if (cargando) return <ActivityIndicator size="large" color="#09134b" style={{ marginTop: 40 }} />;

  return (
    <ScrollView style={s.contenedor} contentContainerStyle={{ paddingBottom: 40 }}>
      <Text style={s.titulo}>Copias de seguridad</Text>
      <Text style={s.nota}>Carpeta de respaldos en el servidor: {carpeta}</Text>

      <View style={s.panel}>
        <Text style={s.subtitulo}>Generar ahora</Text>
        <View style={s.chips}>
          {TIPOS.map(([k, v]) => (
            <Pressable key={k} onPress={() => setTipoAhora(k)} style={[s.chip, tipoAhora === k && s.chipOn]}>
              <Text style={[s.chipTxt, tipoAhora === k && { color: "#fff" }]}>{v}</Text>
            </Pressable>
          ))}
        </View>
        <Pressable style={[s.btn, { marginTop: 12 }, generando && { opacity: 0.6 }]} onPress={generar} disabled={generando}>
          {generando ? <ActivityIndicator color="#fff" /> : <Text style={s.btnTxt}>Generar respaldo</Text>}
        </Pressable>
        {generando && <Text style={s.nota}>Puede tardar unos minutos, no cierre esta pantalla.</Text>}
      </View>

      {prog && (
        <View style={s.panel}>
          <Text style={s.subtitulo}>Programación automática</Text>
          <Pressable style={s.fila} onPress={() => setProg({ ...prog, activa: !prog.activa })}>
            <View style={[s.caja, prog.activa && s.cajaOn]}>{prog.activa && <Text style={{ color: "#fff" }}>✓</Text>}</View>
            <Text>Respaldos automáticos activos</Text>
          </Pressable>

          <Text style={s.label}>Frecuencia</Text>
          <View style={s.chips}>
            {FRECUENCIAS.map(([k, v]) => (
              <Pressable key={k} onPress={() => setProg({ ...prog, frecuencia: k })} style={[s.chip, prog.frecuencia === k && s.chipOn]}>
                <Text style={[s.chipTxt, prog.frecuencia === k && { color: "#fff" }]}>{v}</Text>
              </Pressable>
            ))}
          </View>

          {prog.frecuencia === "SEMANAL" && (
            <>
              <Text style={s.label}>Día de la semana</Text>
              <View style={s.chips}>
                {DIAS.map((d, i) => (
                  <Pressable key={d} onPress={() => setProg({ ...prog, diaSemana: i })} style={[s.chip, prog.diaSemana === i && s.chipOn]}>
                    <Text style={[s.chipTxt, prog.diaSemana === i && { color: "#fff" }]}>{d}</Text>
                  </Pressable>
                ))}
              </View>
            </>
          )}
          {prog.frecuencia === "MENSUAL" && (
            <>
              <Text style={s.label}>Día del mes (1 a 28)</Text>
              <TextInput style={[s.input, { width: 80 }]} keyboardType="number-pad" value={String(prog.diaMes)}
                onChangeText={(t) => setProg({ ...prog, diaMes: Number(t.replace(/\D/g, "")) || 0 })} />
            </>
          )}

          <Text style={s.label}>Hora (HH:MM, 24 horas)</Text>
          <TextInput style={[s.input, { width: 100 }]} value={prog.hora} maxLength={5} onChangeText={(t) => setProg({ ...prog, hora: t })} />

          <Text style={s.label}>Qué respaldar</Text>
          <View style={s.chips}>
            {TIPOS.map(([k, v]) => (
              <Pressable key={k} onPress={() => setProg({ ...prog, tipo: k })} style={[s.chip, prog.tipo === k && s.chipOn]}>
                <Text style={[s.chipTxt, prog.tipo === k && { color: "#fff" }]}>{v}</Text>
              </Pressable>
            ))}
          </View>

          <Pressable style={[s.btn, { backgroundColor: "#10b981", marginTop: 14 }, guardando && { opacity: 0.6 }]} onPress={guardarProg} disabled={guardando}>
            {guardando ? <ActivityIndicator color="#fff" /> : <Text style={s.btnTxt}>Guardar programación</Text>}
          </Pressable>
        </View>
      )}

      <Text style={[s.subtitulo, { marginTop: 18 }]}>Respaldos almacenados</Text>
      {respaldos.length === 0 && <Text style={s.nota}>Aún no hay respaldos.</Text>}
      {respaldos.map((r) => (
        <View key={r.nombre} style={s.tarjeta}>
          <View style={{ flex: 1 }}>
            <Text style={{ fontWeight: "700", color: "#09134b" }}>{r.nombre}</Text>
            <Text style={s.nota}>{fechaHora(r.fecha)} · {tamano(r.tamano)}</Text>
          </View>
          <Pressable style={s.btn} onPress={() => descargar(r.nombre)}><Text style={s.btnTxt}>Descargar</Text></Pressable>
        </View>
      ))}
    </ScrollView>
  );
}

const s = StyleSheet.create({
  contenedor: { flex: 1, backgroundColor: "#f8fafc", padding: 16 },
  titulo: { fontSize: 22, fontWeight: "700", color: "#09134b" },
  subtitulo: { fontSize: 17, fontWeight: "700", color: "#09134b", marginBottom: 8 },
  nota: { color: "#64748b", marginVertical: 4 },
  label: { fontWeight: "600", marginTop: 12, marginBottom: 6, color: "#334155" },
  panel: { backgroundColor: "#fff", borderRadius: 10, padding: 14, marginTop: 12 },
  fila: { flexDirection: "row", gap: 8, alignItems: "center" },
  chips: { flexDirection: "row", flexWrap: "wrap", gap: 6 },
  chip: { paddingHorizontal: 10, paddingVertical: 6, borderRadius: 16, borderWidth: 1, borderColor: "#09134b" },
  chipOn: { backgroundColor: "#09134b" },
  chipTxt: { color: "#09134b", fontSize: 12 },
  input: { borderWidth: 1, borderColor: "#cbd5e1", borderRadius: 8, padding: 9, backgroundColor: "#fff" },
  btn: { backgroundColor: "#09134b", paddingHorizontal: 14, paddingVertical: 10, borderRadius: 8, alignItems: "center" },
  btnTxt: { color: "#fff", fontWeight: "600" },
  caja: { width: 22, height: 22, borderRadius: 4, borderWidth: 1, borderColor: "#09134b", alignItems: "center", justifyContent: "center" },
  cajaOn: { backgroundColor: "#09134b" },
  tarjeta: { backgroundColor: "#fff", borderRadius: 10, padding: 12, marginBottom: 8, flexDirection: "row", alignItems: "center", gap: 8 },
});
