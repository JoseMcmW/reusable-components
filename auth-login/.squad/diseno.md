# Diseño
Base aprobada: `prototipos/B-dividido.html`.
- Tokens: fondo #0f1117, superficie #171a23, texto #eef0f5, texto secundario #9aa1b2, borde #2b3040, acento #f2a93b (texto sobre acento #1a1206), radio 12px. Fuente Inter / system-ui.
- Escritorio: dos columnas; panel lateral de marca reemplazable (texto, logo o imagen). Menos de 760px: solo el formulario.
- Orden del login: título, "Continuar con Google", separador, email, contraseña, enlaces (olvidé / crear cuenta), botón primario.
- Mismo layout público para registro, verificación y recuperación.
- Estados obligatorios: carga, error (por campo y general), éxito y vacío; foco visible y uso por teclado.
- Tema solo oscuro en v0.1.0; todo por variables CSS para cambiarlo en cada app.
- Pendiente: revisión con capturas (móvil, escritorio, contraste) sobre la implementación real.
- Ajuste aprobado (2026-12-04): el borde de campos y botón secundario se aclara hasta al menos 3:1 (WCAG 1.4.11); el valor final está en los tokens del frontend.
