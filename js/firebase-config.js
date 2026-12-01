// Configuración de la app web del ISV.
// La apiKey de una app web de Firebase no es secreta: identifica el proyecto.
// Lo que protege los datos son las reglas de Realtime Database (auth != null).
export const firebaseConfig = {
  apiKey: "AIzaSyDyAJaTuGAJ18llIjFugLL7tX9m-D-m854",
  authDomain: "isv-analizador-de-vibraciones.firebaseapp.com",
  databaseURL: "https://isv-analizador-de-vibraciones-default-rtdb.firebaseio.com",
  projectId: "isv-analizador-de-vibraciones",
  appId: "1:371074477796:web:5adf94ba257fa70b4006f1"
};

// Máquina monitoreada (debe coincidir con MAQUINA_ID del ESP32)
export const MAQUINA_PATH = "isv/torno_skand_motor";
export const MAQUINA_NOMBRE = "Torno SKAND 330×1000T";
export const MAQUINA_PUNTO = "Motor 2 HP · lado polea";

// Motor del torno (placa): 1450 r/min a 50 Hz -> 1x = 24,2 Hz
export const RPM_MOTOR = 1450;

// Línea base del motor (mm/s, mayor eje radial). Medición del 23-11-2026, lado flecha.
// Cámbiala cuando registres una nueva línea base. null = sin línea base.
export const LINEA_BASE_MM_S = 0.764;

// Alerta por tendencia: aumento mayor al 25 % del límite B/C (0,25 × 1,8 = 0,45 mm/s)
export const ALERTA_TENDENCIA_MM_S = 0.45;

// Límites ISO 10816-1, Clase I (mm/s)
export const LIMITES = { AB: 0.71, BC: 1.8, CD: 4.5 };

// Cantidad de mediciones del historial que se cargan en vivo (la exportación descarga todo)
export const HISTORIAL_MAX = 500;
