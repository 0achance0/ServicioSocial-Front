import { API_URL, apiFetch, leerToken } from "@/lib/api";
import * as DocumentPicker from "expo-document-picker";
import * as FileSystem from "expo-file-system/legacy";
import * as Sharing from "expo-sharing";
import { useEffect, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  FlatList,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  View,
} from "react-native";

type EstadoCarta =
  | "NO_HABILITADA"
  | "POR_ENTREGAR"
  | "EN_REVISION"
  | "DENEGADA"
  | "POR_FIRMAR"
  | "FIRMADA";

type AlumnoCarta = {
  numero_control: string;
  nombre: string;
  apellido_uno: string;
  apellido_dos: string | null;
  carrera: string;
  folio_proyecto: string;
  carta_habilitada: boolean;
  memoria_aceptada: boolean;
  estado_carta: EstadoCarta;
  numero_documento: number | null;
  comentario: string | null;
};

const ETIQUETA: Record<EstadoCarta, string> = {
  NO_HABILITADA: "",
  POR_ENTREGAR: "HABILITADA",
  EN_REVISION: "POR VALIDAR",
  DENEGADA: "DENEGADA",
  POR_FIRMAR: "POR FIRMAR",
  FIRMADA: "FIRMADA",
};

const TEXTO: Record<EstadoCarta, string> = {
  NO_HABILITADA: "",
  POR_ENTREGAR:
    "Habilitada. Esperando a que el alumno suba su carta en hoja membretada (PDF).",
  EN_REVISION:
    "El alumno ya subió su carta. Revísala y acéptala o deniégala en Validar documentos.",
  DENEGADA: "La carta fue denegada. Esperando a que el alumno la corrija.",
  POR_FIRMAR: "Carta aceptada. Descárgala, fírmala y súbela firmada en PDF.",
  FIRMADA: "Carta firmada. El alumno ya puede descargarla.",
};

// Alert.alert no hace nada en la versión web de React Native
function avisar(titulo: string, texto: string) {
  if (Platform.OS === "web") window.alert(`${titulo}\n\n${texto}`);
  else Alert.alert(titulo, texto);
}

export default function HabilitarCartas() {
  const [alumnos, setAlumnos] = useState<AlumnoCarta[]>([]);
  const [cargando, setCargando] = useState(true);
  const [refrescando, setRefrescando] = useState(false);
  const [mensaje, setMensaje] = useState("");
  const [procesando, setProcesando] = useState<string | null>(null);
  const [habilitandoTodos, setHabilitandoTodos] = useState(false);

  const elegibles = alumnos.filter(
    (a) => a.estado_carta === "NO_HABILITADA" && a.memoria_aceptada,
  ).length;

  const cargarAlumnos = async (esRefresh = false) => {
    if (esRefresh) setRefrescando(true);
    else setCargando(true);
    setMensaje("");

    try {
      const res = await apiFetch("/api/cartas");
      setAlumnos(res.datos || []);
    } catch (error: any) {
      setMensaje(error.message || "Error al cargar la lista de alumnos.");
    } finally {
      setCargando(false);
      setRefrescando(false);
    }
  };

  useEffect(() => {
    cargarAlumnos();
  }, []);

  const habilitarCarta = async (numeroControl: string) => {
    setProcesando(numeroControl);
    try {
      await apiFetch(`/api/cartas/${numeroControl}/habilitar`, {
        method: "PATCH",
      });
      avisar(
        "Éxito",
        "Carta habilitada. El alumno ya puede descargar el formato.",
      );
      cargarAlumnos(true);
    } catch (error: any) {
      avisar("Error", error.message || "No se pudo habilitar la carta.");
    } finally {
      setProcesando(null);
    }
  };

  const habilitarTodos = async () => {
    setHabilitandoTodos(true);
    try {
      const res = await apiFetch("/api/cartas/habilitar-todos", {
        method: "PATCH",
      });
      avisar("Listo", res.mensaje || "Cartas habilitadas.");
      cargarAlumnos(true);
    } catch (error: any) {
      avisar("Error", error.message || "No se pudieron habilitar las cartas.");
    } finally {
      setHabilitandoTodos(false);
    }
  };

  // Descarga la carta que subió el alumno (PDF en hoja membretada) para firmarla
  const descargarCartaAlumno = async (item: AlumnoCarta) => {
    if (!item.numero_documento) return;
    const nombre = `CONSTANCIA_${item.numero_control}.pdf`;
    try {
      const token = await leerToken();
      const url = `${API_URL}/api/documentos/${item.numero_documento}/archivo`;

      if (Platform.OS === "web") {
        const response = await fetch(url, {
          headers: { Authorization: `Bearer ${token}` },
        });
        if (!response.ok) {
          const err = await response.json().catch(() => ({}));
          throw new Error(err.mensaje || "No se pudo descargar la carta");
        }
        const blob = await response.blob();
        const blobUrl = window.URL.createObjectURL(blob);
        const a = document.createElement("a");
        a.href = blobUrl;
        a.download = nombre;
        document.body.appendChild(a);
        a.click();
        a.remove();
        window.URL.revokeObjectURL(blobUrl);
      } else {
        const dl = await FileSystem.downloadAsync(
          url,
          `${FileSystem.cacheDirectory}${nombre}`,
          { headers: { Authorization: `Bearer ${token}` } },
        );
        if (dl.status !== 200) throw new Error("No se pudo descargar la carta");
        if (await Sharing.isAvailableAsync()) {
          await Sharing.shareAsync(dl.uri);
        }
      }
    } catch (error: any) {
      avisar("Error", error.message || "No se pudo descargar la carta.");
    }
  };

  const subirCartaFirmada = async (numeroControl: string) => {
    const resultado = await DocumentPicker.getDocumentAsync({
      type: "application/pdf",
    });
    if (resultado.canceled) return;

    const archivo = resultado.assets[0];
    const formData = new FormData();

    if (Platform.OS === "web") {
      const respuesta = await fetch(archivo.uri);
      const blob = await respuesta.blob();
      formData.append("archivo", blob, archivo.name);
    } else {
      formData.append("archivo", {
        uri: archivo.uri,
        name: archivo.name,
        type: "application/pdf",
      } as any);
    }

    setProcesando(numeroControl);
    try {
      await apiFetch(`/api/cartas/${numeroControl}/subir`, {
        method: "POST",
        body: formData,
      });
      avisar(
        "Éxito",
        "Carta firmada subida correctamente. El alumno ya puede descargarla.",
      );
      cargarAlumnos(true);
    } catch (error: any) {
      avisar("Error", error.message || "No se pudo subir la carta.");
    } finally {
      setProcesando(null);
    }
  };

  const renderTarjeta = ({ item }: { item: AlumnoCarta }) => {
    const estaProcesando = procesando === item.numero_control;
    const estado = item.estado_carta;

    return (
      <View
        style={[styles.card, item.carta_habilitada && styles.cardHabilitada]}
      >
        <View style={styles.cardHeader}>
          <View style={{ flex: 1 }}>
            <Text style={styles.nombre}>
              {item.nombre} {item.apellido_uno} {item.apellido_dos || ""}
            </Text>
            <Text style={styles.control}>
              No. Control: {item.numero_control}
            </Text>
            <Text style={styles.carrera}>
              {item.carrera} | Folio: {item.folio_proyecto}
            </Text>
          </View>
          {estado !== "NO_HABILITADA" && (
            <View style={styles.badgeHabilitado}>
              <Text style={styles.badgeHabilitadoText}>{ETIQUETA[estado]}</Text>
            </View>
          )}
        </View>

        {estado === "NO_HABILITADA" ? (
          <View>
            {!item.memoria_aceptada && (
              <Text style={styles.textoSinMemoria}>
                Aún no tiene su memoria final aceptada.
              </Text>
            )}
            <Pressable
              style={[
                styles.botonHabilitar,
                (estaProcesando || !item.memoria_aceptada) && { opacity: 0.5 },
              ]}
              onPress={() => habilitarCarta(item.numero_control)}
              disabled={estaProcesando || !item.memoria_aceptada}
            >
              {estaProcesando ? (
                <ActivityIndicator color="#fff" size="small" />
              ) : (
                <Text style={styles.botonHabilitarTexto}>
                  Habilitar Carta de Terminación
                </Text>
              )}
            </Pressable>
          </View>
        ) : (
          <View style={styles.accionesHabilitadas}>
            <Text style={styles.textoHabilitado}>{TEXTO[estado]}</Text>
            {estado === "DENEGADA" && !!item.comentario && (
              <Text style={styles.textoComentario}>
                Motivo: {item.comentario}
              </Text>
            )}

            {(estado === "EN_REVISION" ||
              estado === "POR_FIRMAR" ||
              estado === "FIRMADA") && (
              <View style={styles.botonesFila}>
                <Pressable
                  style={[styles.botonAccion, styles.botonDescargar]}
                  onPress={() => descargarCartaAlumno(item)}
                >
                  <Text style={styles.botonAccionTexto}>
                    {estado === "POR_FIRMAR"
                      ? "1. Descargar carta"
                      : "Ver carta del alumno"}
                  </Text>
                </Pressable>

                {(estado === "POR_FIRMAR" || estado === "FIRMADA") && (
                  <Pressable
                    style={[
                      styles.botonAccion,
                      styles.botonSubir,
                      estaProcesando && { opacity: 0.7 },
                    ]}
                    onPress={() => subirCartaFirmada(item.numero_control)}
                    disabled={estaProcesando}
                  >
                    {estaProcesando ? (
                      <ActivityIndicator color="#fff" size="small" />
                    ) : (
                      <Text style={styles.botonAccionTexto}>
                        {estado === "FIRMADA"
                          ? "Reemplazar firmada"
                          : "2. Subir firmada"}
                      </Text>
                    )}
                  </Pressable>
                )}
              </View>
            )}
          </View>
        )}
      </View>
    );
  };

  return (
    <View style={styles.container}>
      <Text style={styles.titulo}>Cartas de Terminación</Text>
      <Text style={styles.subtitulo}>
        Puedes habilitar la carta de quienes ya tienen su memoria final
        aceptada. El alumno la sube en hoja membretada; cuando la aceptes en
        Validar documentos, descárgala, fírmala y súbela en PDF para que el
        alumno pueda descargarla.
      </Text>

      <Pressable
        style={[
          styles.botonTodos,
          (elegibles === 0 || habilitandoTodos) && { opacity: 0.5 },
        ]}
        onPress={habilitarTodos}
        disabled={elegibles === 0 || habilitandoTodos}
      >
        {habilitandoTodos ? (
          <ActivityIndicator color="#fff" size="small" />
        ) : (
          <Text style={styles.botonHabilitarTexto}>
            Habilitar a todos los que cumplen ({elegibles})
          </Text>
        )}
      </Pressable>

      {!!mensaje && <Text style={styles.mensajeError}>{mensaje}</Text>}

      {cargando && !refrescando ? (
        <View style={styles.centrado}>
          <ActivityIndicator size="large" color="#09134b" />
          <Text style={styles.cargandoTexto}>Cargando alumnos...</Text>
        </View>
      ) : (
        <FlatList
          data={alumnos}
          keyExtractor={(item) => item.numero_control}
          renderItem={renderTarjeta}
          contentContainerStyle={styles.lista}
          refreshing={refrescando}
          onRefresh={() => cargarAlumnos(true)}
          ListEmptyComponent={
            <Text style={styles.vacio}>
              No hay alumnos con programas asignados actualmente.
            </Text>
          }
        />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  textoSinMemoria: {
    fontFamily: "NotoSerif_400Regular",
    fontSize: 12,
    color: "#b45309",
    textAlign: "center",
    marginBottom: 8,
  },
  botonTodos: {
    backgroundColor: "#10b981",
    paddingVertical: 12,
    borderRadius: 8,
    alignItems: "center",
    marginBottom: 16,
  },
  textoComentario: {
    fontFamily: "NotoSerif_400Regular",
    fontSize: 13,
    color: "#991b1b",
    textAlign: "center",
    marginTop: -6,
    marginBottom: 4,
  },
  container: {
    flex: 1,
    padding: 24,
    backgroundColor: "#f8fafc",
  },
  titulo: {
    fontFamily: "NotoSerif_700Bold",
    fontSize: 24,
    color: "#0f172a",
  },
  subtitulo: {
    fontFamily: "NotoSerif_400Regular",
    fontSize: 13,
    color: "#64748b",
    marginBottom: 20,
    lineHeight: 18,
  },
  lista: {
    gap: 16,
    paddingBottom: 24,
  },
  card: {
    backgroundColor: "#fff",
    borderRadius: 12,
    padding: 16,
    borderLeftWidth: 4,
    borderLeftColor: "#cbd5e1",
    elevation: 2,
  },
  cardHabilitada: {
    borderLeftColor: "#10b981",
  },
  cardHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "flex-start",
    marginBottom: 12,
  },
  nombre: {
    fontFamily: "NotoSerif_700Bold",
    fontSize: 16,
    color: "#1e293b",
    marginBottom: 4,
  },
  control: {
    fontFamily: "NotoSerif_400Regular",
    fontSize: 13,
    color: "#64748b",
    marginBottom: 2,
  },
  carrera: {
    fontFamily: "NotoSerif_400Regular",
    fontSize: 12,
    color: "#94a3b8",
  },
  badgeHabilitado: {
    backgroundColor: "#dcfce7",
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 4,
  },
  badgeHabilitadoText: {
    fontFamily: "NotoSerif_700Bold",
    fontSize: 10,
    color: "#166534",
  },
  botonHabilitar: {
    backgroundColor: "#09134b",
    paddingVertical: 10,
    borderRadius: 8,
    alignItems: "center",
  },
  botonHabilitarTexto: {
    fontFamily: "NotoSerif_700Bold",
    color: "#fff",
    fontSize: 14,
  },
  accionesHabilitadas: {
    backgroundColor: "#f0fdf4",
    padding: 12,
    borderRadius: 8,
  },
  textoHabilitado: {
    fontFamily: "NotoSerif_400Regular",
    fontSize: 13,
    color: "#166534",
    textAlign: "center",
    marginBottom: 12,
  },
  botonesFila: {
    flexDirection: "row",
    gap: 10,
  },
  botonAccion: {
    flex: 1,
    paddingVertical: 10,
    borderRadius: 8,
    alignItems: "center",
    justifyContent: "center",
  },
  botonDescargar: {
    backgroundColor: "#3b82f6", // Azul
  },
  botonSubir: {
    backgroundColor: "#10b981", // Verde
  },
  botonAccionTexto: {
    fontFamily: "NotoSerif_700Bold",
    color: "#fff",
    fontSize: 13,
  },
  centrado: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
    padding: 24,
  },
  cargandoTexto: {
    fontFamily: "NotoSerif_400Regular",
    fontSize: 14,
    color: "#64748b",
    marginTop: 12,
  },
  vacio: {
    fontFamily: "NotoSerif_400Regular",
    fontSize: 14,
    color: "#64748b",
    textAlign: "center",
    marginTop: 24,
  },
  mensajeError: {
    fontFamily: "NotoSerif_400Regular",
    fontSize: 14,
    color: "#dc2626",
    textAlign: "center",
    marginBottom: 16,
  },
});
