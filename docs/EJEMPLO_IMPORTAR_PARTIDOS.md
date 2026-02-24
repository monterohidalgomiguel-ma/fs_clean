# Cómo meter datos en Excel/Google Sheets para importar partidos en la APK

La importación de partidos se hace **desde Google Sheets** (la APK llama a tu Google Apps Script, que lee la hoja "Partidos"). Puedes preparar los datos en Excel y luego **pegarlos o subirlos** a esa hoja en Google Sheets.

---

## 1. Cabecera obligatoria de la hoja "Partidos"

La **primera fila** debe ser exactamente esta (cada celda es una columna). Si la pestaña "Partidos" está vacía, al hacer **Importar** o **Exportar** desde la APK el script crea automáticamente esta cabecera completa.

Orden de columnas:
- **Columnas 1–7:** `f` | `fecha` | `rival` | `goles_favor` | `goles_contra` | `Ubicion` | `Tipo_Competicion`
- **Columnas 8–67 (goles 1 a 20):** `autor_gol1`, `quinteto_gol1`, `minuto_Gol1`, `autor_gol2`, `quinteto_gol2`, `minuto_Gol2`, ... hasta `autor_gol20`, `quinteto_gol20`, `minuto_Gol20`
- **Columnas 68–107 (asistencia):** `jugador_1`, `asist_1`, `jugador_2`, `asist_2`, ... hasta `jugador_20`, `asist_20`

**Total: 107 columnas** (7 + 20×3 + 20×2).

---

## 2. Significado de las columnas

| Columna           | Descripción |
|-------------------|-------------|
| **f**             | Identificador del partido (opcional; puede estar vacío). |
| **fecha**         | Fecha del partido. Ejemplo: `15/02/2025` o `20/02/2025`. |
| **rival**         | Nombre del equipo rival. |
| **goles_favor**   | Goles que hemos marcado (número). |
| **goles_contra**  | Goles que ha marcado el rival (número). |
| **Ubicion**       | `LOCAL` o `VISITANTE`. |
| **Tipo_Competicion** | `LIGA`, `COPA`, `AMISTOSO` u otro. |
| **autor_gol1** … **autor_gol20** | Nombre del jugador que marca cada gol. Si solo hay 5 goles, rellena solo autor_gol1…autor_gol5; el resto vacío. |
| **quinteto_gol1** … **quinteto_gol20** | Opcional; quinteto en pista en el momento del gol (puedes dejarlo vacío si no tienes cronómetro). |
| **minuto_Gol1** … **minuto_Gol20** | Minuto del gol (opcional). Formato `min:seg` (ej. `15:30`). Si no tienes tiempos, déjalos vacíos. **Al exportar desde la APK**, si el partido tiene datos del cronómetro, aquí se exporta automáticamente el minuto y segundo de cada gol. |
| **jugador_1** … **jugador_20** | Nombre del jugador en la convocatoria (hasta 20 por partido). |
| **asist_1** … **asist_20** | Asistencia de ese jugador: **AS** (asistió), **AV** (ausente con aviso), **NA** (no asistió). Debe coincidir con el orden de `jugador_1`…`jugador_20`. **Al exportar desde la APK** se rellenan automáticamente con la convocatoria y su estado. |

---

## 3. Ejemplo: un partido con 5 goles (3 Pepe, 1 Jacinto, 1 Paco), sin tiempos

- **Cabecera:** la de la tabla anterior (fila 1).
- **Fila 2 (un partido):**

| f | fecha | rival | goles_favor | goles_contra | Ubicion | Tipo_Competicion | autor_gol1 | quinteto_gol1 | minuto_Gol1 | autor_gol2 | quinteto_gol2 | minuto_Gol2 | autor_gol3 | quinteto_gol3 | minuto_Gol3 | autor_gol4 | quinteto_gol4 | minuto_Gol4 | autor_gol5 | quinteto_gol5 | minuto_Gol5 | autor_gol6 | quinteto_gol6 | minuto_Gol6 | ... (resto vacíos hasta gol20) |
|---|-------|-------|-------------|--------------|---------|------------------|------------|---------------|-------------|------------|---------------|-------------|------------|---------------|-------------|------------|---------------|-------------|------------|---------------|-------------|------------|---------------|-------------|----------------------------------|
|  | 15/02/2025 | Rival Ejemplo | 5 | 0 | LOCAL | LIGA | Pepe |  |  | Pepe |  |  | Pepe |  |  | Jacinto |  |  | Paco |  |  |  |  |  |  |

En texto (para copiar/pegar en la **fila 2** de Google Sheets, celda por celda o pegando por columnas):

- **A2 (f):** vacío  
- **B2 (fecha):** `15/02/2025`  
- **C2 (rival):** `Rival Ejemplo`  
- **D2 (goles_favor):** `5`  
- **E2 (goles_contra):** `0`  
- **F2 (Ubicion):** `LOCAL`  
- **G2 (Tipo_Competicion):** `LIGA`  
- **H2 (autor_gol1):** `Pepe`  
- **I2 (quinteto_gol1):** vacío  
- **J2 (minuto_Gol1):** vacío  
- **K2 (autor_gol2):** `Pepe`  
- **L2 (quinteto_gol2):** vacío  
- **M2 (minuto_Gol2):** vacío  
- **N2 (autor_gol3):** `Pepe`  
- **O2 (quinteto_gol3):** vacío  
- **P2 (minuto_Gol3):** vacío  
- **Q2 (autor_gol4):** `Jacinto`  
- **R2 (quinteto_gol4):** vacío  
- **S2 (minuto_Gol4):** vacío  
- **T2 (autor_gol5):** `Paco`  
- **U2 (quinteto_gol5):** vacío  
- **V2 (minuto_Gol5):** vacío  
- Del **autor_gol6** al **minuto_Gol20**: dejar vacío.

---

## 4. Pasos para importar en la APK

1. En **Google Sheets**, abre el libro que usa tu Google Apps Script (el que tiene el ID configurado en el script).
2. Ve a la hoja **"Partidos"**.
3. Pon la **cabecera** en la fila 1 (las 67 columnas indicadas).
4. A partir de la fila 2, pega o escribe los partidos (como el ejemplo de arriba).
5. En la **APK**: Menú → **Gestión de datos** → **Partidos** → **IMPORTAR**.  
   La app leerá esos datos desde Google Sheets y reemplazará los partidos actuales por los de la hoja.

---

## 5. Nombres de jugadores

Los **nombres** que pongas en `autor_gol1`, `autor_gol2`, etc. deben coincidir con los de tu **Plantilla** (por ejemplo el nombre que usas en la app: "Pepe", "Jacinto", "Paco"). Si no existe ese jugador en la plantilla, la app puede crear una entrada de convocatoria por ese nombre igualmente.

---

## 6. Resumen mínimo para tu ejemplo

- **Header (fila 1):**  
  `f` | `fecha` | `rival` | `goles_favor` | `goles_contra` | `Ubicion` | `Tipo_Competicion` | `autor_gol1` | `quinteto_gol1` | `minuto_Gol1` | … hasta `autor_gol20` | `quinteto_gol20` | `minuto_Gol20`

- **Una fila de datos (ejemplo):**  
  vacío | 15/02/2025 | Rival Ejemplo | 5 | 0 | LOCAL | LIGA | Pepe | vacío | vacío | Pepe | vacío | vacío | Pepe | vacío | vacío | Jacinto | vacío | vacío | Paco | vacío | vacío | (resto vacío hasta columna 67).

Con la hoja "Partidos" así, la importación desde la APK debería cargar ese partido con los 5 goles repartidos entre Pepe (3), Jacinto (1) y Paco (1).

---

## 7. Exportar desde la APK (incluye minuto y segundo si existen)

Cuando **exportas** partidos desde la APK (Gestión de datos → Partidos → EXPORTAR):

- Si el partido tiene datos del **cronómetro** (`eventosGoles`): se exportan **autor**, **quinteto en pista** y **minuto:segundo** de cada gol (por ejemplo `15:30`) en las columnas `autor_gol`, `quinteto_gol` y `minuto_Gol`.
- Si el partido no tiene cronómetro (solo goles anotados a mano): se exportan autor y goles; `minuto_Gol` y `quinteto_gol` quedan vacíos.
