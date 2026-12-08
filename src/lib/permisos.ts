import { apiFetch } from "@/lib/api";

// Ruta del menú -> módulo de la matriz de permisos. Ajuste los href a los de su menú.
export const MODULO_POR_RUTA: Record<string, string> = {
  "/gestionar-alumnos": "alumnos",
  "/propuestas": "propuestas",
  "/banco-programas": "banco",
  "/validar-documentos": "documentos",
  "/habilitar-cartas": "cartas",
  "/reportes": "reportes",
  "/registro-jefes": "jefes",
};

export type PermisosUsuario = Record<string, Record<string, boolean>>;

export async function cargarPermisos(): Promise<PermisosUsuario | null> {
  try {
    const r = await apiFetch("/api/permisos/mios");
    return r.datos.permisos;
  } catch {
    return null; // si falla, no se oculta nada (el servidor igual hace cumplir los permisos)
  }
}

// true si la opción debe mostrarse. Rutas sin módulo asociado siempre se muestran.
export function puedeVer(permisos: PermisosUsuario | null, href: string): boolean {
  const modulo = MODULO_POR_RUTA[href];
  if (!permisos || !modulo) return true;
  return permisos[modulo]?.ver !== false;
}
