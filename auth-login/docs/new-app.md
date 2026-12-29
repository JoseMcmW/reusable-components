# Una app nueva a partir de auth-login

Comandos para PowerShell. Hacen falta Git, Docker con Compose v2 y Node en el host (para el script; no instala nada).

## 1. Crear la app

Desde `reusable-components\auth-login`:

```powershell
node scripts/rename.mjs mi-app --display-name "Mi App" --mail-from "Mi App <no-reply@mi-app.com>" --out ..\..\mi-app
```

Agregá `--dry-run` al mismo comando para ver antes qué cambiaría, sin escribir nada. Solo el nombre es obligatorio (más `--out` o `--in-place`).

Genera en `mi-app\` la app en la raíz, con el nombre nuevo en el proyecto Compose, la base de datos, los paquetes `@mi-app/*`, el remitente, el título, el panel lateral, Swagger, la suite E2E y el workflow de CI. No copia `.env`, dependencias, `.squad/` ni este script. La documentación del componente queda en `docs/component/` y los datos usados, en `component-origin.json`.

Si preferís copiar la carpeta a mano y renombrarla donde quedó: `node <ruta a reusable-components>\auth-login\scripts\rename.mjs mi-app --in-place --source <tu copia>`. Se niega a hacerlo dentro de este repositorio. Poné antes a la carpeta el nombre de la app (`mi-app`): el workflow de CI apunta a esa carpeta y el script avisa si no coincide.

## 2. Primer commit y rama `component`

La rama `component` guarda el componente tal como salió del script. Es lo que permite traer correcciones después, así que **creala antes de cambiar nada**:

```powershell
cd ..\..\mi-app
git init -b main
git add -A
git commit -m "Create app from auth-login"
git branch component
```

Después, arrancá como indica el [README](../README.md#instalación-y-arranque): copiar `.env.example` a `.env`, `docker compose up -d --build --wait` y aplicar las migraciones.

## 3. Hacerla tuya

| Qué | Dónde |
|---|---|
| Pantalla de inicio y demás páginas con sesión | `frontend/src/app/private-pages.tsx` |
| Ruta del inicio (por ejemplo `/dashboard`) | `paths.home` en `frontend/src/app/routes.ts` |
| Cierre de sesión | `<LogoutButton />`, de `@/features/auth`, donde quieras |
| Cambio de email | un enlace a `paths.changeEmail` donde la persona administre su cuenta (el de ejemplo está en `features/home`) |
| Cómo lo reconocen los E2E | `e2e/support/home.ts` |
| Nombre, lema y logo | `frontend/src/shared/content/brand.ts` (la imagen va en `frontend/public/`) |
| Imagen del panel izquierdo del acceso (opcional) | `panelImage` en `brand.ts`; el archivo, en `frontend/public/` ([cómo se ve](../README.md#imagen-del-panel)) |
| Nombre que muestran los correos | `common.brand` en `backend/src/modules/mail/templates/texts.ts` |
| Textos, tono e idioma | `frontend/src/shared/content/texts.ts` y `backend/src/modules/mail/templates/texts.ts` |
| Color de la marca (`--primary`) y colores de ambos temas | tokens en `frontend/src/index.css` (los correos repiten los colores en `backend/src/modules/mail/templates/layout.ts`: cambialos juntos) |

Al reemplazar las páginas de ejemplo, borrá `features/home/` (con sus pruebas) y `e2e/tests/app/example-home.spec.ts`, y quitá de `texts.ts` los bloques `home` y `admin` cuando `e2e/support/home.ts` ya no los use. Las pruebas de acceso no usan tus páginas: montan las de reemplazo de `frontend/src/test/pages.tsx`.

`backend/test/openapi.e2e-spec.ts` compara la lista exacta de endpoints: sumá ahí los tuyos.

## 4. Traer correcciones del componente

Para apps creadas con el script desde la 0.2.0. Con `main` sin cambios pendientes:

1. En `reusable-components`, actualizá y ubicate en la versión que querés (`git pull`; `git switch --detach auth-login-vX.Y.Z`).
2. En tu app, abrí la rama `component` en una carpeta aparte y vaciala:

```powershell
git worktree add ..\mi-app-component component
git -C ..\mi-app-component rm -r -q .
```

3. Regenerala con los mismos datos de `component-origin.json` (desde `reusable-components\auth-login`):

```powershell
node scripts/rename.mjs mi-app --display-name "Mi App" --mail-from "Mi App <no-reply@mi-app.com>" --out ..\..\mi-app-component
```

4. Guardá el resultado y mezclalo con tu app:

```powershell
git -C ..\mi-app-component add -A
git -C ..\mi-app-component commit -m "Update auth-login component"
git worktree remove ..\mi-app-component
git merge component
```

5. Resolvé los conflictos (aparecen donde vos y el componente cambiaron las mismas líneas). Si hay conflicto en `package-lock.json`, quedate con una de las dos versiones y corré `npm install`. Si borraste las páginas de ejemplo y el componente las cambió, confirmá el borrado con `git rm`.
6. Revisá `docs/component/CHANGELOG.md`, aplicá migraciones nuevas y corré pruebas y E2E.

### Saber si tu app está al día

Desde `reusable-components\auth-login`:

```powershell
node scripts/check-version.mjs ..\..\mi-app
```

Compara la versión de `component-origin.json` de tu app con la última publicada (tags `auth-login-vX.Y.Z`). El paso 3 de arriba regenera ese archivo, así que la versión se actualiza sola al traer una nueva. Si la app se copió a mano y no lo tiene, crealo en su raíz con la versión que tiene: `{ "component": "auth-login", "version": "0.2.0" }`.

## 5. Una app que copió la 0.1.0 a mano

No tiene rama `component`. Se puede construir la diferencia entre las dos versiones, ya renombrada, y aplicarla como un solo commit. Desde `reusable-components`, con `$work` en una carpeta vacía fuera de tus repositorios:

```powershell
$work = "C:\ruta\a\una\carpeta\vacia"
git archive --format=zip -o "$work\v010.zip" auth-login-v0.1.0
Expand-Archive "$work\v010.zip" "$work\v010"
node auth-login\scripts\rename.mjs mi-app --source "$work\v010\auth-login" --out "$work\upgrade"
git -C "$work\upgrade" init -q -b main
git -C "$work\upgrade" add -A
git -C "$work\upgrade" commit -q -m "auth-login 0.1.0"
git -C "$work\upgrade" rm -r -q .
node auth-login\scripts\rename.mjs mi-app --out "$work\upgrade"
git -C "$work\upgrade" add -A
git -C "$work\upgrade" commit -q -m "Update auth-login from 0.1.0"
```

Usá en `mi-app` el nombre y el alcance que tiene tu app. Después, en una rama nueva de tu app:

```powershell
git fetch "$work\upgrade" main
git cherry-pick FETCH_HEAD
```

Si el componente está en una subcarpeta, agregá `-Xsubtree=<carpeta>` al `cherry-pick`. La 0.2.0 mueve los textos a archivos nuevos, así que **esperá conflictos** en las pantallas que hayas editado: quedate con la estructura nueva y pasá tus textos a `texts.ts`. Si el resultado no convence, `git cherry-pick --abort` deja todo como estaba.
