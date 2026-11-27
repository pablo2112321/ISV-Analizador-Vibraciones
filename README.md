# ISV | Monitor de vibraciones

Dashboard responsivo de producción para monitorear el analizador del **Torno Skand**. Firebase Realtime Database es la única fuente de datos; no hay modo demo ni valores simulados. Utiliza Firebase JS SDK 11, Chart.js 4 y Lucide desde CDN, sin Node.js, npm o proceso de compilación.

## Configuración

1. Confirma la URL `databaseURL` en `js/firebase-config.js`; la configuración incluida apunta a `isv-analizador-de-vibraciones-default-rtdb`.
2. La aplicación escucha en tiempo real:
   - `isv/torno_skand_motor/ultima`
   - `isv/torno_skand_motor/mediciones`
3. Usa **Reconectar** para volver a abrir las suscripciones de Firebase. El control de rango filtra los puntos visibles (10, 30 o todos), y los botones X/Y/Z muestran u ocultan cada eje en ambos gráficos.
4. Si el proyecto requiere opciones adicionales del SDK, agrega la configuración web de Firebase (por ejemplo, `apiKey`, `authDomain` y `projectId`) al objeto `firebaseConfig`. La clave web no es un secreto; nunca incluyas credenciales de cuentas de servicio en el frontend.
5. Si Firebase devuelve `permission_denied`, revisa las reglas de lectura o configura la autenticación adecuada. El dashboard no reemplaza ni simula datos ante un error de permisos.

## Reglas de seguridad

El dashboard solo lee datos y no escribe en la base. Si el dashboard debe ser públicamente accesible sin iniciar sesión, las reglas pueden permitir lectura únicamente del nodo de este equipo y negar escrituras:

```json
{
  "rules": {
    "isv": {
      "torno_skand_motor": {
        ".read": true,
        ".write": false
      }
    }
  }
}
```

La lectura pública hace visible ese historial a cualquier persona. Para telemetría privada, no publiques reglas de lectura abiertas: configura autenticación de Firebase y reglas con `auth != null` (o una autorización más restrictiva) antes del despliegue. No uses reglas abiertas de escritura.

## Ejecución y despliegue

Para desarrollo local, sirve esta carpeta con cualquier servidor estático local; abrir `index.html` directamente puede impedir que el navegador cargue módulos ES o conecte con Firebase. No se requiere compilación.

### GitHub Pages

1. Sube estos archivos a un repositorio.
2. En **Settings → Pages**, selecciona la rama y la carpeta raíz (`/`) como fuente.
3. Guarda y espera a que GitHub publique el sitio.

### Cloudflare Pages

1. Conecta el repositorio en **Workers & Pages → Create → Pages**.
2. Selecciona **None** como framework preset.
3. Deja el comando de compilación vacío y define la carpeta raíz del proyecto como directorio de salida.

Los dos servicios publican los archivos tal cual. La aplicación y sus dependencias CDN requieren conexión a Internet.
