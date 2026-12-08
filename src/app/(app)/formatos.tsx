import { useAuth } from "@/context/AuthContext";
import { API_URL, apiFetch, leerToken } from "@/lib/api";
import { useEffect, useState } from "react";
import {
  ActivityIndicator,
  FlatList,
  Pressable,
  StyleSheet,
  Text,
  View,
} from "react-native";

type Formato = {
  tipo: string;
  nombre: string;
};

type EstadoConstancia =
  | "NO_HABILITADA"
  | "POR_ENTREGAR"
  | "EN_REVISION"
  | "DENEGADA"
  | "POR_FIRMAR"
  | "FIRMADA";

type ExpedienteInfo = {
  expedienteCompleto: boolean;
  faltantes: string[];
  formatos: Formato[];
  constancia: {
    estado: EstadoConstancia;
    comentario: string | null;
    periodo: string | null;
  };
};

// Aviso por etapa de la constancia
const AVISO: Record<EstadoConstancia, string> = {
  NO_HABILITADA:
    "Tu constancia debe ser habilitada por el Departamento (requiere tu memoria final aceptada).",
  POR_ENTREGAR:
    "Habilitada. Descarga el formato, imprímelo en hoja membretada, recaba firma y sello, y súbelo en PDF en Subir documento.",
  EN_REVISION: "Tu constancia está en revisión.",
  DENEGADA:
    "Tu constancia fue rechazada. Corrígela y vuelve a subirla en Subir documento.",
  POR_FIRMAR: "Tu constancia fue aceptada y está en proceso de firma.",
  FIRMADA: "Tu constancia está lista. Ya puedes descargarla.",
};

export default function Formatos() {
  const { user } = useAuth();
  const [info, setInfo] = useState<ExpedienteInfo | null>(null);
  const [cargando, setCargando] = useState(true);
  const [refrescando, setRefrescando] = useState(false);
  const [descargando, setDescargando] = useState<string | null>(null);
  const [mensaje, setMensaje] = useState("");

  const cargarFormatos = async (esRefresh = false) => {
    if (esRefresh) setRefrescando(true);
    else setCargando(true);
    setMensaje("");

    try {
      const res = await apiFetch("/api/documentos/formatos");
      setInfo(res.datos);
    } catch (error: any) {
      setMensaje(error.message || "Error al cargar los formatos.");
    } finally {
      setCargando(false);
      setRefrescando(false);
    }
  };

  useEffect(() => {
    cargarFormatos();
  }, []);

  const descargarFormato = async (tipo: string) => {
    setDescargando(tipo);
    setMensaje("");

    try {
      const token = await leerToken();
      const url = `${API_URL}/api/documentos/generar/${tipo}`;

      const response = await fetch(url, {
        headers: { Authorization: `Bearer ${token}` },
      });

      if (!response.ok) {
        const err = await response.json().catch(() => ({}));
        throw new Error(err.mensaje || "Error al generar el documento");
      }

      const contentType = response.headers.get("content-type");
      const esPDF = contentType?.includes("pdf");
      const extension = esPDF ? "pdf" : "docx";

      const blob = await response.blob();
      const blobUrl = window.URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = blobUrl;
      a.download = `${tipo}${esPDF ? "_FIRMADA" : ""}_${user?.numero_control}.${extension}`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      window.URL.revokeObjectURL(blobUrl);
    } catch (error: any) {
      setMensaje(error.message || "No se pudo descargar el documento.");
    } finally {
      setDescargando(null);
    }
  };

  const renderTarjeta = ({ item }: { item: Formato }) => {
    const estaDescargando = descargando === item.tipo;
    const esConstancia = item.tipo === "CONSTANCIA";
    const c = info?.constancia;

    // La constancia solo se descarga en dos momentos: el formato (habilitada o rechazada)
    // y el PDF firmado. En los demás pasos solo se muestra el aviso.
    const botonActivo = esConstancia
      ? c?.estado === "POR_ENTREGAR" ||
        c?.estado === "DENEGADA" ||
        c?.estado === "FIRMADA"
      : !!info?.expedienteCompleto;
    const textoBoton =
      esConstancia && c?.estado === "FIRMADA"
        ? "Descargar firmada"
        : "Descargar";

    return (
      <View style={styles.card}>
        <View style={styles.cardInfo}>
          <Text style={styles.nombre}>{item.nombre}</Text>
          <Text style={styles.tipo}>
            {esConstancia && c ? AVISO[c.estado] : "Formato oficial"}
          </Text>
          {esConstancia && !!c?.periodo && c.estado !== "NO_HABILITADA" && (
            <Text style={styles.tipo}>Periodo: {c.periodo}</Text>
          )}
          {esConstancia && c?.estado === "DENEGADA" && !!c.comentario && (
            <Text style={styles.comentario}>Motivo: {c.comentario}</Text>
          )}
        </View>

        <Pressable
          style={[
            styles.boton,
            (estaDescargando || !botonActivo) && styles.botonDeshabilitado,
          ]}
          onPress={() => descargarFormato(item.tipo)}
          disabled={estaDescargando || !botonActivo}
        >
          {estaDescargando ? (
            <ActivityIndicator color="#fff" size="small" />
          ) : (
            <Text style={styles.botonTexto}>{textoBoton}</Text>
          )}
        </Pressable>
      </View>
    );
  };

  // La constancia va al final de la lista, con el mismo diseño que los demás formatos
  const lista: Formato[] = info
    ? [...info.formatos, { tipo: "CONSTANCIA", nombre: "Carta de terminación" }]
    : [];

  return (
    <View style={styles.container}>
      <Text style={styles.titulo}>Formatos y Documentos</Text>
      <Text style={styles.subtitulo}>
        Descarga los formatos oficiales para tu Servicio Social. Los documentos
        se generan automáticamente con tus datos y los del programa asignado.
      </Text>

      {!!mensaje && <Text style={styles.mensajeError}>{mensaje}</Text>}

      {cargando && !refrescando ? (
        <View style={styles.centrado}>
          <ActivityIndicator size="large" color="#09134b" />
          <Text style={styles.cargandoTexto}>Verificando expediente...</Text>
        </View>
      ) : (
        <>
          {info && !info.expedienteCompleto && (
            <View style={styles.alertaRoja}>
              <Text style={styles.alertaTitulo}>Expediente incompleto</Text>
              <Text style={styles.alertaTexto}>
                Para poder descargar tus documentos, primero debes completar lo
                siguiente:
              </Text>
              <View style={styles.listaFaltantes}>
                {info.faltantes.map((faltante, index) => (
                  <Text key={index} style={styles.bullet}>
                    • {faltante}
                  </Text>
                ))}
              </View>
            </View>
          )}

          {info && info.expedienteCompleto && (
            <View style={styles.alertaVerde}>
              <Text style={styles.alertaVerdeTexto}>
                Tu expediente está completo. Ya puedes descargar tus formatos.
              </Text>
            </View>
          )}

          <FlatList
            data={lista}
            keyExtractor={(item) => item.tipo}
            renderItem={renderTarjeta}
            contentContainerStyle={styles.lista}
            refreshing={refrescando}
            onRefresh={() => cargarFormatos(true)}
            ListEmptyComponent={
              <Text style={styles.vacio}>
                No hay formatos disponibles en este momento.
              </Text>
            }
          />
        </>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  comentario: {
    fontFamily: "NotoSerif_700Bold",
    fontSize: 12,
    color: "#991b1b",
    marginTop: 4,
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
    gap: 12,
    paddingBottom: 24,
  },
  card: {
    backgroundColor: "#fff",
    borderRadius: 12,
    padding: 16,
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.05,
    shadowRadius: 6,
    elevation: 2,
  },
  cardInfo: {
    flex: 1,
    paddingRight: 12,
  },
  nombre: {
    fontFamily: "NotoSerif_700Bold",
    fontSize: 16,
    color: "#1e293b",
    marginBottom: 4,
  },
  tipo: {
    fontFamily: "NotoSerif_400Regular",
    fontSize: 12,
    color: "#64748b",
  },
  boton: {
    backgroundColor: "#09134b",
    paddingVertical: 8,
    paddingHorizontal: 16,
    borderRadius: 8,
    minWidth: 100,
    alignItems: "center",
    justifyContent: "center",
  },
  botonDeshabilitado: {
    backgroundColor: "#cbd5e1",
  },
  botonTexto: {
    fontFamily: "NotoSerif_700Bold",
    color: "#fff",
    fontSize: 13,
  },
  alertaRoja: {
    backgroundColor: "#fee2e2",
    padding: 16,
    borderRadius: 8,
    marginBottom: 16,
    borderLeftWidth: 4,
    borderLeftColor: "#ef4444",
  },
  alertaTitulo: {
    fontFamily: "NotoSerif_700Bold",
    fontSize: 15,
    color: "#991b1b",
    marginBottom: 4,
  },
  alertaTexto: {
    fontFamily: "NotoSerif_400Regular",
    fontSize: 13,
    color: "#991b1b",
    marginBottom: 8,
  },
  listaFaltantes: {
    marginLeft: 8,
  },
  bullet: {
    fontFamily: "NotoSerif_400Regular",
    fontSize: 13,
    color: "#991b1b",
    marginBottom: 2,
    textTransform: "capitalize",
  },
  alertaVerde: {
    backgroundColor: "#dcfce7",
    padding: 16,
    borderRadius: 8,
    marginBottom: 16,
    borderLeftWidth: 4,
    borderLeftColor: "#22c55e",
  },
  alertaVerdeTexto: {
    fontFamily: "NotoSerif_700Bold",
    fontSize: 14,
    color: "#166534",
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
