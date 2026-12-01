# ISV · Monitor de vibraciones (versión 2)

App web del **Indicador de Severidad Vibratoria (ISV)**. Muestra en vivo la medición del motor del torno SKAND 330×1000T que el ESP32 envía a Firebase Realtime Database.

## Archivos

```
index.html              página
css/styles.css          estilos
js/firebase-config.js   proyecto Firebase, máquina, línea base y límites ISO
js/app.js               lógica: Firebase, gráficos, semáforo, tabla, exportación
```

## Qué muestra

- **Semáforo ISV**: velocidad radial (mm/s), zona ISO 10816-1 Clase I (A, B, C o D), acción recomendada y posición en la escala 0–6 mm/s.
- **Velocidad por eje**: X, Y y Z con su frecuencia dominante. El eje axial aparece atenuado, porque no se usa para clasificar.
- **Tendencia vs línea base**: diferencia con la línea base del motor y alerta si sube más de 0,45 mm/s (25 % del límite B/C).
- **Enlace y adquisición**: cada cuánto llegan datos, frecuencia de muestreo, desbordes y mediciones cargadas.
- **Gráfico de tendencia** con las zonas ISO de fondo, la línea base y la línea de alerta. Rangos: Sesión, 1 h, 24 h y Todo. Escala ajustada o ISO 0–6 mm/s.
- **Espectro** de velocidad por bandas de 10 Hz de la última medición, con marcas en 1x, 2x y 3x del giro del motor (24,2 Hz) y en 100 Hz.
- **Frecuencia dominante** de cada eje en el tiempo.
- **Tabla** con las últimas 12 mediciones completas.
- **Exportar CSV**: descarga el historial completo, separado por punto y coma y con coma decimal (Excel en español).

## Por qué ahora es más rápida

1. El ESP32 (programa `ISV_firebase_v2`) publica `/vivo` después de cada bloque, cada ≈ 3 s, en vez de una vez por medición (≈ 15 s).
2. El ESP32 mantiene abierta la conexión segura con Firebase y envía cada medición en una sola petición.
3. La app ya no descarga todo el historial cada vez que llega una medición: carga las últimas 500 una vez y después recibe solo las nuevas.
4. Los gráficos se actualizan sin animaciones y como máximo una vez por cuadro de pantalla.

## Estructura en Realtime Database

```
isv/torno_skand_motor/
  vivo        promedio móvil de los últimos 4 bloques (cada ≈ 3 s)
  ultima      última medición completa
  espectro    {f0, df, x[99], y[99], z[99]} en mm/s RMS por banda
  mediciones/<hora en ms>   historial
```

Cada medición tiene: `t` (hora en ms), `fecha`, `n`, `fs_Hz`, `desbordes`, `vX`, `vY`, `vZ`, `fX`, `fY`, `fZ`, `v_radial`, `zona`, `valida` y `eje_axial`. La app también lee las mediciones antiguas, guardadas con claves automáticas.

## Reglas de Realtime Database

```json
{
  "rules": {
    "isv": {
      ".read": "auth != null",
      ".write": "auth != null"
    }
  }
}
```

La app pide correo y contraseña de un usuario de **Authentication → Usuarios**. Conviene crear un usuario distinto al del ESP32 para quienes solo miran los datos.

## Publicarla

La página usa módulos de JavaScript, así que **no funciona abriendo `index.html` con doble clic**. Hay que servirla desde una dirección web:

- **GitHub Pages** (Settings → Pages → rama `main`, carpeta raíz). En un repositorio privado, GitHub Pages requiere un plan pagado; si no lo tienes, usa Firebase Hosting.
- **Firebase Hosting**, gratis en el plan Spark.
- **Para probar en el PC**: la extensión *Live Server* de VS Code, que abre la página en `http://127.0.0.1:5500`.

**Importante para iniciar sesión:** en Firebase, ve a **Authentication → Configuración → Dominios autorizados** y agrega el dominio donde publiques la app (por ejemplo `tu-usuario.github.io`). `localhost` y los dominios de Firebase Hosting ya vienen autorizados. `127.0.0.1` puede que no, y en ese caso también hay que agregarlo.

## Modo demostración

Agrega `?demo=1` a la dirección (o usa el botón de la pantalla de acceso) para ver la app con **datos simulados**. Arriba aparece un aviso visible, para no confundirlos con mediciones reales.

## Ajustes en `js/firebase-config.js`

- `LINEA_BASE_MM_S`: línea base del motor. Hoy es 0,764 mm/s (23-11-2026, lado flecha).
- `RPM_MOTOR`: 1450 r/min (placa del motor).
- `HISTORIAL_MAX`: mediciones que se cargan en vivo (500).
- `MAQUINA_PATH`: debe coincidir con `MAQUINA_ID` del ESP32.
