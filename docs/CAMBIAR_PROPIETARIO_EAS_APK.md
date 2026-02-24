# Cambiar propietario de la APK y usuario de EAS (nueva APK)

## Resumen

- **Versiones**: Si creas una **app nueva** en Play Store (nuevo package), puedes **empezar en 1.0.0 / versionCode 1**. Si mantienes el mismo package (misma ficha en Play), debes **subir versión** (p. ej. 1.6.7, versionCode 14).
- **Drive y Sheets**: La app **no** usa la cuenta de Expo para acceder a Google. Usa una **URL de Apps Script** y **IDs** (libro, carpetas). Esos recursos pertenecen a la **cuenta de Google** donde está el Sheet y el script. **Aunque cambies el usuario de Expo/EAS**, la APK seguirá usando los **mismos archivos de Drive/Sheets** mientras no cambies en el código `GOOGLE_SCRIPT_URL`, `SPREADSHEET_ID` y los `FOLDER_ID_*`. Quien tenga el Sheet y el script en su cuenta de correo sigue siendo el dueño de los datos.

---

## 1. Qué implica “cambiar propietario”

- **Nuevo usuario/cuenta de Expo** (el que hace `eas build` y tiene el proyecto en expo.dev).
- **Nuevo proyecto EAS** (nuevo `projectId`), asociado a esa cuenta.
- **Opcional pero recomendado si quieres “otra app” en Play Store**: **nuevo package de Android** (p. ej. `com.nuevopropietario.futsal`). Así la nueva cuenta “posee” una ficha nueva en la tienda.

---

## 2. Versiones: ¿cambiar o no?

| Situación | Versión / versionCode | Comentario |
|-----------|------------------------|------------|
| **Nueva app en Play Store** (nuevo package) | Puedes usar **1.0.0** y **versionCode 1** | Play la trata como app nueva. |
| **Misma app en Play Store** (mismo package) | Debes **incrementar** (p. ej. 1.6.7, versionCode 14) | Play exige versión mayor a la publicada. |

Si cambias de propietario y quieres una APK “desde cero” en la tienda, lo habitual es **nuevo package + versiones 1.0.0 / 1**.

---

## 3. Drive y Sheets: ¿siguen siendo los mismos?

**Sí.** El acceso a Google no depende del usuario de Expo.

- La app solo tiene en código:
  - **GOOGLE_SCRIPT_URL**: URL del despliegue del Apps Script.
  - **SPREADSHEET_ID**: ID del libro de Sheets.
  - **FOLDER_ID_FOTOS**, **FOLDER_ID_ACTAS**: IDs de carpetas en Drive.

- Esos recursos (Sheet, Script, carpetas) pertenecen a la **cuenta de Google** donde los creaste. El script se ejecuta en los servidores de Google con esa cuenta.

- La **cuenta de Expo** solo se usa para:
  - Hacer el build en EAS.
  - Publicar/actualizar en expo.dev (updates, etc.).

Por tanto: **si cambias el usuario de Expo**, pero **no tocas** en el código la URL del script ni los IDs del libro/carpetas, la APK nueva **seguirá usando los mismos archivos de Drive/Sheets** (los de la otra cuenta de correo que sea propietaria del Sheet y del script).

---

## 4. Pasos para nueva APK con nuevo propietario (Expo/EAS)

### 4.1 Nueva cuenta Expo

- Crear (o usar) otra cuenta en [expo.dev](https://expo.dev).
- En tu PC: `eas logout` y luego `eas login` con la nueva cuenta.

### 4.2 Nuevo proyecto EAS (nuevo projectId)

- En la **nueva** cuenta: [expo.dev](https://expo.dev) → Create project (o desde CLI).
- EAS te asignará un **nuevo projectId**. Debes usarlo en el proyecto.

### 4.3 Cambiar en el proyecto

**app.json** (o `app.config.js`):

- **owner**: nombre de usuario de la **nueva** cuenta Expo (p. ej. `nuevopropietario`).
- **extra.eas.projectId**: el **nuevo** projectId del proyecto creado en la nueva cuenta.
- **updates.url**: debe apuntar al nuevo proyecto, p. ej.  
  `https://u.expo.dev/<NUEVO_PROJECT_ID>`.

**Si quieres una app nueva en Play Store** (recomendado al cambiar propietario):

- **android.package**: nuevo package, p. ej. `com.nuevopropietario.futsal` (único, en formato inverso).
- **version**: p. ej. `"1.0.0"`.
- **android.versionCode**: p. ej. `1`.
- **ios.buildNumber**: p. ej. `1` (si luego generas iOS).

**package.json**:

- **version**: mismo que en `app.json` (p. ej. `1.0.0`).

**android/app/build.gradle** (si existe y lo editas a mano):

- `versionCode` y `versionName` alineados con app.json (p. ej. 1 y `"1.0.0"`).
- El **applicationId** suele tomarlo EAS de `app.json` → `android.package`; si no, ponlo igual que `android.package`.

No hace falta tocar **googleSheetsService.ts** ni los IDs de Drive/Sheets si quieres seguir usando los mismos archivos.

### 4.4 Primera build con la nueva cuenta

```bash
cd c:\fs2_clean
eas build --platform android --profile production
```

Cuando pida crear keystore, acepta (para la nueva app). Luego descargas la APK/AAB desde el enlace de EAS (ya con la nueva cuenta).

---

## 5. Resumen rápido

- **Versiones**: Nueva app (nuevo package) → 1.0.0 / versionCode 1. Misma app (mismo package) → subir versión y versionCode.
- **Expo/EAS**: Cambiar usuario y projectId (y opcionalmente package) según los pasos de arriba.
- **Drive/Sheets**: No dependen del usuario de Expo. Mientras no cambies `GOOGLE_SCRIPT_URL`, `SPREADSHEET_ID` ni los `FOLDER_ID_*`, la APK (con el nuevo propietario Expo) **seguirá usando los mismos archivos de Drive propiedad de la otra cuenta de correo**.

---

## 6. Configuración actual (monterohidalgomiguel)

En el proyecto ya está configurado:

- **owner**: `monterohidalgomiguel` (cuenta Expo)
- **Correo EAS**: `monterohidalgomiguel@gmail.com` (es el que debes usar para iniciar sesión en Expo)
- **Versiones a 1 / 1.0.0**: `app.json` (version 1.0.0, versionCode 1, buildNumber 1), `package.json` (version 1.0.0), `android/app/build.gradle` (versionCode 1, versionName "1.0.0")

El **projectId** y **updates.url** siguen apuntando al proyecto antiguo. Debes crear el proyecto nuevo en la cuenta `monterohidalgomiguel` y actualizar esos valores (ver abajo).

---

## 7. Acciones por tu parte

1. **Iniciar sesión en Expo con la nueva cuenta**
   - En la terminal: `eas logout` y luego `eas login`.
   - Usa el correo **monterohidalgomiguel@gmail.com** y la contraseña de esa cuenta.

2. **Crear el proyecto en expo.dev (cuenta monterohidalgomiguel)**
   - Entra en [expo.dev](https://expo.dev) con monterohidalgomiguel@gmail.com.
   - Crea un **nuevo proyecto** (o enlázalo desde la CLI cuando hagas el primer build).
   - Si EAS te pide “Link to existing project” o “Create new”, elige **Create new** para que te asigne un **nuevo projectId**.

3. **Actualizar projectId y updates.url en el proyecto**
   - Cuando tengas el **nuevo projectId** (en la web del proyecto o tras el primer `eas build`), edita `app.json`:
     - `extra.eas.projectId` → el nuevo UUID.
     - `updates.url` → `https://u.expo.dev/<NUEVO_PROJECT_ID>`.

4. **Generar la APK**
   - En la raíz del proyecto: `eas build --platform android --profile production`.
   - Si pregunta por credenciales Android (keystore), acepta generar nuevas para esta cuenta/proyecto.
   - Descarga la APK/AAB desde el enlace que te da EAS.

5. **Play Store (si aplica)**
   - Si es la primera vez con esta cuenta: registra como desarrollador en Google Play Console con monterohidalgomiguel@gmail.com.
   - Sube la AAB/APK a la ficha de la app (nueva o existente, según si cambiaste o no el package).

**Nota:** No hace falta tocar nada de Drive/Sheets en el código; la app seguirá usando los mismos archivos mientras no cambies los IDs ni la URL del script.
