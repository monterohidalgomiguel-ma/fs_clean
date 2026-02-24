# Actualización v1.0.1 – Build de actualización APK

## Versiones actualizadas

| Archivo | Campo | Antes | Después |
|---------|--------|--------|---------|
| **app.json** | version | 1.0.0 | **1.0.1** |
| **app.json** | android.versionCode | 1 | **2** |
| **app.json** | ios.buildNumber | 1 | **2** |
| **app.json** | runtimeVersion | 1.0.0 | **1.0.1** |
| **package.json** | version | 1.0.0 | **1.0.1** |
| **android/app/build.gradle** | versionCode | 1 | **2** |
| **android/app/build.gradle** | versionName | "1.0.0" | **"1.0.1"** |

---

## Cambios incluidos en esta actualización

1. **Plantilla – Subida de foto del jugador**
   - Corregido el flujo de subida de foto: permisos, manejo de errores y mensajes al usuario.
   - En Android, si la imagen tiene URI `content://`, se copia antes a caché y luego se lee (evita fallos de lectura).
   - Si la subida a Drive falla o hay error de red, se muestra un aviso y la foto se guarda solo en el dispositivo.

2. **Plantilla – Galería (expo-image-picker)**
   - Uso de `mediaTypes: ['images']` en lugar de `ImagePicker.MediaType.Images` para compatibilidad con expo-image-picker v17 (evita el error "Cannot read property images of undefined").

3. **Plantilla – FileSystem (Expo SDK 54)**
   - Uso de `expo-file-system/legacy` para evitar la deprecación de `copyAsync` y que la subida de foto siga funcionando.

4. **Stats – Confirmación antes de eliminar**
   - Al pulsar eliminar (X) en una **sesión de entrenamiento** se muestra un diálogo: "¿Eliminar la sesión de entrenamiento del [fecha]?" con opciones Cancelar / Eliminar.
   - Al pulsar eliminar (X) en un **partido** se muestra: "¿Eliminar el partido contra [rival] ([fecha])?" con Cancelar / Eliminar.
   - Reduce borrados accidentales.

---

## Cómo generar el build de actualización (APK/AAB)

### Build Android (Google Play)

```bash
cd c:\fs2_clean
npx eas build --platform android --profile production
```

Al finalizar, descarga el artefacto desde el enlace de EAS y súbelo en Play Console (Producción o Prueba interna).

### Actualización OTA (solo JS, sin nueva app en tiendas)

Si los usuarios ya tienen la app instalada y quieres que reciban solo los cambios de código:

```bash
cd c:\fs2_clean
npx eas update --branch production --message "v1.0.1"
```

### Requisitos

- [EAS CLI](https://docs.expo.dev/build/setup/) instalado: `npm install -g eas-cli`
- Sesión iniciada: `eas login`
- Proyecto vinculado a EAS (ya configurado en `app.json`)
