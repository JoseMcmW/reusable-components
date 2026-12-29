# Diseño
Base aprobada desde 0.4.0: propuesta B de `prototipos/C-premium.html` (antes, `prototipos/B-dividido.html`). Los prototipos son la referencia de esa decisión; lo que vale es el código.
- Tokens: en `frontend/src/index.css`, cada color con `light-dark(<claro>, <oscuro>)`. Radio 12 px. Fuente Inter, con `system-ui` de respaldo.
- Una sola escena: la marca a un lado (lema grande y anillos de fondo) y el formulario en una tarjeta. Menos de 760 px: solo la tarjeta, encabezada por el logo y el nombre. La marca se cambia en `frontend/src/shared/content/brand.ts`.
- Orden del login: título, "Continuar con Google", separador, email, contraseña, enlaces (olvidé / crear cuenta), botón primario.
- Mismo layout público para registro, verificación y recuperación.
- Errores: los de un campo, debajo del campo; los generales, en un toast de Sonner arriba al centro (0.8.0), uno a la vez, que se cierra con su botón o con Escape. La página se desplaza en la ventana y cada pantalla arranca arriba.
- Soporte visual: desde 320 px de ancho y letra de hasta el 200 %.
- Estados obligatorios: carga, error (por campo y general), éxito y vacío; foco visible y uso por teclado.
- Tema claro y oscuro desde 0.2.0 (sistema por defecto, elección guardada); todo por variables CSS para cambiarlo en cada app.
- Contraste calculado desde los tokens de `frontend/src/index.css` (WCAG: texto 4.5, bordes de controles 3). El E2E `e2e/tests/app/ui.spec.ts` mide los mismos pares en el navegador.

| Par | Claro | Oscuro |
|---|---|---|
| Texto / fondo | 17.38 | 16.55 |
| Texto / superficie | 15.80 | 15.24 |
| Texto secundario / fondo | 7.10 | 7.29 |
| Texto secundario / superficie | 6.45 | 6.72 |
| Enlace (primario) / fondo | 6.39 | 9.45 |
| Texto del botón / primario | 6.39 | 9.28 |
| Error / fondo | 6.54 | 8.27 |
| Éxito / fondo | 7.00 | 11.33 |
| Borde de campo / fondo | 4.10 | 3.56 |
| Borde de campo / superficie | 3.73 | 3.28 |

- Ajuste aprobado (2026-12-04): el borde de campos y botón secundario se aclara hasta al menos 3:1 (WCAG 1.4.11); el valor final está en los tokens del frontend.
