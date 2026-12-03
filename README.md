# YouTube Radio

Aplicación web para organizar y reproducir contenido de canales públicos de YouTube mediante el reproductor oficial de YouTube.

## Arquitectura inicial

- **Frontend:** aplicación web estática en `public/`.
- **Backend:** Cloudflare Worker en `src/index.js`.
- **Base de datos:** Cloudflare D1, mediante el binding `DB`.
- **Migraciones:** SQL en `migrations/`.

La aplicación no extrae ni retransmite pistas de audio de YouTube. El contenido de YouTube se reproduce con el reproductor oficial y sujeto a sus condiciones.

## Estructura

- `public/`: interfaz web.
- `src/`: API del Worker.
- `migrations/`: esquema de D1.

## Configuración pendiente

1. Configurar el identificador real de la base D1 en la configuración de Wrangler.
2. Aplicar las migraciones.
3. Configurar `YOUTUBE_API_KEY` como secret del Worker cuando implementemos la búsqueda de canales.
4. Desplegar el Worker y publicar el frontend.

No incluyas claves API ni secretos en el repositorio.
