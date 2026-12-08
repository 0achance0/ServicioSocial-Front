import { apiFetch } from "@/lib/api";
import { avisar, descargarProtegido, fechaHora } from "@/lib/adminUtil";
import { useCallback, useEffect, useState } from "react";
import {
  ActivityIndicator, FlatList, Pressable, ScrollView, StyleSheet, Text, TextInput, View,
} from "react-native";

type Registro = { id_bitacora: number; usuario: string | null; accion: string; fecha: string; detalle: string | null };

const FECHA = /^\d{4}-\d{2}-\d{2}$/;

export default function Bitacora() {
  const [registros, setRegistros] = useState<Registro[]>([]);
  const [acciones, setAcciones] = useState<string[]>([]);
  const [usuario, setUsuario] = useState("");
  const [desde, setDesde] = useState("");
  const [hasta, setHasta] = useState("");
  const [accion, setAccion] = useState("");
  const [pagina, setPagina] = useState(1);
  const [paginas, setPaginas] = useState(1);
  const [total, setTotal] = useState(0);
  const [cargando, setCargando] = useState(true);
  const [exportando, setExportando] = useState(false);
  const [mensaje, setMensaje] = useState("");

  const filtros = () => {
    const p = new URLSearchParams();
    if (usuario.trim()) p.set("usuario", usuario.trim());
    if (accion) p.set("accion", accion);
    if (desde) p.set("desde", desde);
    if (hasta) p.set("hasta", hasta);
    return p;
  };

  const fechasValidas = () => {
    if ((desde && !FECHA.test(desde)) || (hasta && !FECHA.test(hasta))) {
      setMensaje("Las fechas deben tener el formato AAAA-MM-DD (por ejemplo 2026-03-15).");
      return false;
    }
    if (desde && hasta && desde > hasta) {
      setMensaje("La fecha inicial no puede ser posterior a la final.");
      return false;
    }
    return true;
  };

  const consultar = useCallback(async (pag = 1) => {
    if (!fechasValidas()) return;
    setCargando(true);
    setMensaje("");
    try {
      const p = filtros();
      p.set("pagina", String(pag));
      const res = await apiFetch(`/api/bitacora?${p.toString()}`);
      setRegistros(res.datos.registros);
      setPagina(res.datos.pagina);
      setPaginas(res.datos.paginas);
      setTotal(res.datos.total);
      if (!res.datos.total) setMensaje(res.mensaje);
    } catch (e: any) {
      setMensaje(e.message || "No se pudo consultar la bitácora.");
    } finally {
      setCargando(false);
    }
  }, [usuario, accion, desde, hasta]);

  useEffect(() => {
    apiFetch("/api/bitacora/acciones").then((r) => setAcciones(r.datos || [])).catch(() => {});
    consultar(1);
  }, []);

  const exportar = async () => {
    if (!fechasValidas()) return;
    setExportando(true);
    try {
      const hoy = new Date().toISOString().slice(0, 10).replace(/-/g, "");
      await descargarProtegido(`/api/bitacora/exportar?${filtros().toString()}`, `bitacora_${hoy}.xlsx`);
    } catch (e: any) {
      avisar("Error", e.message || "No se pudo exportar la bitácora.");
    } finally {
      setExportando(false);
    }
  };

  const limpiar = () => {
    setUsuario(""); setAccion(""); setDesde(""); setHasta("");
    setTimeout(() => consultar(1), 0);
  };

  return (
    <View style={s.contenedor}>
      <Text style={s.titulo}>Bitácora del sistema</Text>
      <Text style={s.nota}>Solo consulta: los registros no se pueden modificar ni eliminar.</Text>

      <View style={s.panel}>
        <View style={s.fila}>
          <TextInput style={[s.input, { flex: 1 }]} placeholder="Usuario" value={usuario} onChangeText={setUsuario} autoCapitalize="none" />
          <TextInput style={[s.input, { width: 130 }]} placeholder="Desde AAAA-MM-DD" value={desde} onChangeText={setDesde} />
          <TextInput style={[s.input, { width: 130 }]} placeholder="Hasta AAAA-MM-DD" value={hasta} onChangeText={setHasta} />
        </View>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginVertical: 8 }}>
          {["", ...acciones].map((a) => (
            <Pressable key={a || "todas"} onPress={() => setAccion(a)} style={[s.chip, accion === a && s.chipOn]}>
              <Text style={[s.chipTxt, accion === a && { color: "#fff" }]}>{a || "TODAS"}</Text>
            </Pressable>
          ))}
        </ScrollView>
        <View style={s.fila}>
          <Pressable style={s.btn} onPress={() => consultar(1)}><Text style={s.btnTxt}>Buscar</Text></Pressable>
          <Pressable style={[s.btn, s.btnClaro]} onPress={limpiar}><Text style={[s.btnTxt, { color: "#09134b" }]}>Limpiar</Text></Pressable>
          <Pressable style={[s.btn, { backgroundColor: "#10b981" }]} onPress={exportar} disabled={exportando}>
            {exportando ? <ActivityIndicator color="#fff" /> : <Text style={s.btnTxt}>Exportar a Excel</Text>}
          </Pressable>
        </View>
      </View>

      {mensaje ? <Text style={s.mensaje}>{mensaje}</Text> : null}
      {cargando ? (
        <ActivityIndicator size="large" color="#09134b" style={{ marginTop: 20 }} />
      ) : (
        <FlatList
          data={registros}
          keyExtractor={(r) => String(r.id_bitacora)}
          ListHeaderComponent={total ? <Text style={s.nota}>{total} registro(s)</Text> : null}
          renderItem={({ item }) => (
            <View style={s.tarjeta}>
              <View style={s.fila}>
                <Text style={s.accion}>{item.accion}</Text>
                <Text style={s.fecha}>{fechaHora(item.fecha)}</Text>
              </View>
              <Text style={s.usuario}>Usuario: {item.usuario || "Sistema"}</Text>
              {item.detalle ? <Text style={s.detalle}>{item.detalle}</Text> : null}
            </View>
          )}
          ListFooterComponent={
            paginas > 1 ? (
              <View style={[s.fila, { justifyContent: "center", marginVertical: 12 }]}>
                <Pressable style={[s.btn, pagina <= 1 && s.off]} disabled={pagina <= 1} onPress={() => consultar(pagina - 1)}>
                  <Text style={s.btnTxt}>Anterior</Text>
                </Pressable>
                <Text style={{ alignSelf: "center" }}>{pagina} / {paginas}</Text>
                <Pressable style={[s.btn, pagina >= paginas && s.off]} disabled={pagina >= paginas} onPress={() => consultar(pagina + 1)}>
                  <Text style={s.btnTxt}>Siguiente</Text>
                </Pressable>
              </View>
            ) : null
          }
        />
      )}
    </View>
  );
}

const s = StyleSheet.create({
  contenedor: { flex: 1, backgroundColor: "#f8fafc", padding: 16 },
  titulo: { fontSize: 22, fontWeight: "700", color: "#09134b" },
  nota: { color: "#64748b", marginVertical: 4 },
  panel: { backgroundColor: "#fff", borderRadius: 10, padding: 12, marginVertical: 8 },
  fila: { flexDirection: "row", gap: 8, flexWrap: "wrap", justifyContent: "space-between" },
  input: { borderWidth: 1, borderColor: "#cbd5e1", borderRadius: 8, padding: 8, backgroundColor: "#fff" },
  chip: { paddingHorizontal: 10, paddingVertical: 6, borderRadius: 16, borderWidth: 1, borderColor: "#09134b", marginRight: 6 },
  chipOn: { backgroundColor: "#09134b" },
  chipTxt: { color: "#09134b", fontSize: 12 },
  btn: { backgroundColor: "#09134b", paddingHorizontal: 14, paddingVertical: 9, borderRadius: 8, alignItems: "center" },
  btnClaro: { backgroundColor: "#e2e8f0" },
  btnTxt: { color: "#fff", fontWeight: "600" },
  off: { opacity: 0.4 },
  mensaje: { color: "#ef4444", marginVertical: 6 },
  tarjeta: { backgroundColor: "#fff", borderRadius: 10, padding: 12, marginBottom: 8, borderLeftWidth: 4, borderLeftColor: "#09134b" },
  accion: { fontWeight: "700", color: "#09134b" },
  fecha: { color: "#64748b", fontSize: 12 },
  usuario: { color: "#334155", marginTop: 2 },
  detalle: { color: "#475569", marginTop: 4, fontSize: 12 },
});
