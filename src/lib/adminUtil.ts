import { API_URL, leerToken } from "@/lib/api";
import * as FileSystem from "expo-file-system/legacy";
import * as Sharing from "expo-sharing";
import { Alert, Platform } from "react-native";

// Alert.alert no hace nada en la versión web de React Native
export function avisar(titulo: string, texto: string) {
  if (Platform.OS === "web") window.alert(`${titulo}\n\n${texto}`);
  else Alert.alert(titulo, texto);
}

// Descarga un archivo protegido por token (web: blob; móvil: caché + compartir)
export async function descargarProtegido(ruta: string, nombre: string) {
  const token = await leerToken();
  const url = `${API_URL}${ruta}`;
  if (Platform.OS === "web") {
    const r = await fetch(url, { headers: { Authorization: `Bearer ${token}` } });
    if (!r.ok) {
      const err = await r.json().catch(() => ({}));
      throw new Error(err.mensaje || "No se pudo descargar el archivo");
    }
    const blob = await r.blob();
    const blobUrl = window.URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = blobUrl;
    a.download = nombre;
    document.body.appendChild(a);
    a.click();
    a.remove();
    window.URL.revokeObjectURL(blobUrl);
  } else {
    const dl = await FileSystem.downloadAsync(url, `${FileSystem.cacheDirectory}${nombre}`, {
      headers: { Authorization: `Bearer ${token}` },
    });
    if (dl.status !== 200) throw new Error("No se pudo descargar el archivo");
    if (await Sharing.isAvailableAsync()) await Sharing.shareAsync(dl.uri);
  }
}

export const fechaHora = (iso: string) => {
  const d = new Date(iso);
  return isNaN(d.getTime())
    ? ""
    : d.toLocaleString("es-MX", { dateStyle: "short", timeStyle: "short" });
};

export const estilos = {
  azul: "#09134b",
  verde: "#10b981",
  rojo: "#ef4444",
  fondo: "#f8fafc",
};
