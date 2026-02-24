# Subir actualización v1.6.4

## Versiones actualizadas
- **package.json**: 1.6.3 → 1.6.4
- **app.json**: version 1.6.4, versionCode 11 (Android), buildNumber 11 (iOS)
- **android/app/build.gradle**: versionCode 11, versionName "1.6.4"

---

## Opción A: Actualización OTA (solo código, sin nueva app en tiendas)

Para que los usuarios que ya tienen la app reciban los cambios sin pasar por Play Store / App Store:

```bash
cd c:\fs2_clean
npx eas update --branch production --message "v1.6.4"
```

(Si usas otro branch, cambia `production` por el tuyo, por ejemplo `preview`.)

---

## Opción B: Nueva build para subir a Google Play (Android)

Para generar un AAB/APK y subirlo a Play Store:

```bash
cd c:\fs2_clean
npx eas build --platform android --profile production
```

Cuando termine, descarga el artefacto desde el enlace de EAS y súbelo en Play Console (Producción o Prueba interna).

---

## Opción C: Nueva build para iOS (App Store)

```bash
cd c:\fs2_clean
npx eas build --platform ios --profile production
```

---

## Requisitos
- Tener [EAS CLI](https://docs.expo.dev/build/setup/) instalado: `npm install -g eas-cli`
- Estar logueado: `eas login`
- Proyecto ya vinculado a EAS (tu `app.json` ya tiene `projectId`)

---

## Si el build falla ("build command failed")

1. **Ver el error completo**: En [expo.dev](https://expo.dev) → tu proyecto → Builds → clic en el build fallido → pestaña "Logs". Ahí sale el error real (Gradle, NDK, plugin, etc.).

2. **Build con más salida en local** (opcional):
   ```bash
   npx eas build --platform android --profile production --no-wait
   ```
   Luego revisa los logs del build en la web.

3. **Causas habituales**:
   - Falta un **plugin** en `app.json` para un módulo nativo (ej. `expo-calendar`). En este proyecto está añadido el plugin de `expo-calendar` para permisos de calendario.
   - Límite de builds del plan Free: el mensaje indica que se han usado los builds de Android del mes; esperar al reseteo o mejorar plan.
   - Actualizar EAS CLI si está desactualizado: `npm install -g eas-cli`.
