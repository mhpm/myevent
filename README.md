# Invitaciones

App sencilla para confirmar asistencia a eventos. React + Vite + Tailwind + Supabase.

## Cómo funciona
1. En `/` creas el evento (nombre, fecha, lugar, mensaje e imagen de invitación).
2. Te lleva a la página de organizador (`/admin/:id?t=llave`) con el **link para invitados** (`/e/:id`), botón de copiar y de WhatsApp.
3. Los invitados abren el link, ven la imagen, escriben su nombre y tocan **Confirmar asistencia**.
4. En la página de organizador ves la lista de confirmados (se refresca sola cada 15 s).

No hay login: el organizador entra con un link secreto (la llave `t`). Tus eventos se guardan en este navegador en "Mis eventos"; para verlos desde otro dispositivo usa "copiar link de organizador".

## Configurar Supabase (gratis, 5 minutos)
1. Crea una cuenta y un proyecto en https://supabase.com
2. Ve a **SQL Editor → New query**, pega el contenido de `supabase/schema.sql` y dale **Run**.
3. Ve a **Project Settings → API** y copia la *Project URL* y la *Publishable key*.
4. Copia `.env.example` a `.env` y pega esos valores.
5. `npm install` y `npm run dev`.

## Publicar
Sube el repo a Vercel o Netlify y agrega las mismas variables `VITE_SUPABASE_URL` y `VITE_SUPABASE_PUBLISHABLE_KEY`. Ya incluye `vercel.json` y `public/_redirects` para que funcionen los links.
