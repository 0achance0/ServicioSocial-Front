import { ROLES, rutaInicio } from "@/constants/menu";
import { useAuth } from "@/context/AuthContext";
import { apiFetch } from "@/lib/api";
import { useRouter } from "expo-router";
import { useState } from "react";
import {
  Image,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  useWindowDimensions,
  View,
} from "react-native";

// Usuarios de prueba, luego los reemplazamos
// const USUARIOS: Record<string, { password: string; rol: Rol }> = {
//   alumno: { password: "1234", rol: "alumno" },
//   jefe: { password: "1234", rol: "jefe" },
//   admin: { password: "1234", rol: "admin" },
// };

export default function Login() {
  const [usuario, setUsuario] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [cargando, setCargando] = useState(false);
  const { login } = useAuth();
  const router = useRouter();
  const { width } = useWindowDimensions();
  const esAncha = width > 768;

  const entrar = async () => {
    if (!usuario.trim() || !password) {
      setError("Ingresa usuario y contraseña");
      return;
    }
    setCargando(true);
    setError("");
    try {
      const r = await apiFetch("/api/auth/login", {
        method: "POST",
        body: JSON.stringify({ usuario: usuario.trim(), contrasena: password }),
      });
      const rol = ROLES[r.datos.rol];
      await login({
        token: r.datos.token,
        rol,
        usuario: r.datos.usuario,
        nombre: r.datos.nombre,
      });
      router.replace(rutaInicio(rol) as any);
    } catch (e: any) {
      setError(e.message);
    } finally {
      setCargando(false);
    }
  };

  return (
    <View style={styles.container}>
      <View style={StyleSheet.absoluteFill} pointerEvents="none">
        <Image
          source={require("@/assets/images/grecas.png")}
          style={styles.grecaArriba}
          resizeMode="repeat"
        />
        <Image
          source={require("@/assets/images/grecas.png")} // <-- Cambia esto por la ruta de tu imagen
          style={styles.grecaAbajo}
          resizeMode="repeat"
        />
      </View>
      <View style={styles.contenido}>
        {/* Mitad izquierda */}
        {esAncha && (
          <View style={styles.izquierda}>
            <Image
              source={require("@/assets/images/LOGO_TECNM_BLANCO.png")}
              style={styles.imagen}
              resizeMode="contain"
            />
          </View>
        )}

        {/* Mitad derecha*/}
        <View style={styles.derecha}>
          <View style={styles.card}>
            <Text style={styles.title}>Servicio Social</Text>
            <Text style={[styles.title, styles.subtitle]}>ITC</Text>
            <TextInput
              style={styles.input}
              placeholder="Usuario"
              autoCapitalize="none"
              value={usuario}
              onChangeText={setUsuario}
            />
            <TextInput
              style={styles.input}
              onSubmitEditing={entrar}
              placeholder="Contraseña"
              secureTextEntry
              value={password}
              onChangeText={setPassword}
            />
            {!!error && <Text style={styles.error}>{error}</Text>}
            <Pressable
              style={styles.button}
              onPress={entrar}
              disabled={cargando}
            >
              <Text style={styles.buttonText}>
                {cargando ? "Entrando..." : "Iniciar sesión"}
              </Text>
            </Pressable>
          </View>
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    flexDirection: "row",
    backgroundColor: "#1C3B6B",
    position: "relative",
    overflow: "hidden",
  },
  grecaArriba: {
    position: "absolute",
    top: 0,
    width: "100%",
    height: 25, // Ajusta la altura según tu imagen. Si la imagen es alta, ponle 40 o 50
    opacity: 0.6,
  },
  grecaAbajo: {
    position: "absolute",
    bottom: 0, // Esto ahora sí funcionará correctamente
    width: "100%",
    height: 25,
    opacity: 0.6,
  },
  contenido: {
    flex: 1,
    flexDirection: "row",
  },
  izquierda: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
  },
  imagen: {
    width: "100%",
    height: "100%",
    // marginBottom: 20,
    // alignSelf: "flex-start",
  },
  derecha: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
    padding: 24,
  },
  card: {
    width: "100%",
    maxWidth: 400,
    backgroundColor: "#e3ebee",
    padding: 50,
    borderRadius: 25,
    gap: 8,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.3,
    shadowRadius: 5,
    elevation: 8,
  },
  title: {
    fontFamily: "NotoSerif_700Bold",
    fontSize: 34,
    textAlign: "center",
    color: "#1e293b",
    marginBottom: 3,
  },
  subtitle: { fontSize: 28, color: "#1e293b" },
  input: {
    fontFamily: "NotoSerif_400Regular",
    borderWidth: 1,
    borderColor: "#50606c",
    borderRadius: 10,
    padding: 12,
    fontSize: 15,
  },
  error: { fontFamily: "NotoSerif_400Regular", color: "#dc2626", fontSize: 13 },
  button: {
    backgroundColor: "#5a656a",
    padding: 14,
    borderRadius: 10,
    alignItems: "center",
  },
  buttonText: {
    fontFamily: "NotoSerif_400Regular",
    color: "#fff",
    fontSize: 15,
  },
});
