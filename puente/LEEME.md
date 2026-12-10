# Puente STOCK VULCA: el stock del sistema, en vivo en la página

```
Sistema (SQL Server)  →  puente (tu PC)  →  Supabase (nube)  →  página web
  se factura y resta       lee cada 20 s      guarda el stock     se actualiza sola
```

- **El puente solo LEE la base del sistema.** No escribe ni cambia nada, y lee sin
  bloquear tablas, así que no hace esperar a nadie mientras se factura.
- La página pregunta cada 15 segundos si hubo cambios y trae **solo lo que cambió**.
  Una venta se ve en la página entre 20 y 40 segundos después, sin recargar.
- Si el puente se corta (PC apagada, sin internet), la página sigue mostrando el
  último stock y arriba aparece en naranja **"Sin conexión desde 14:32"**.
- Si Supabase no responde, la página muestra los Excel de `data/` como siempre.

---

## Instalación (una sola vez)

### 1. Crear la base en Supabase (gratis)

1. Entrá a <https://supabase.com>, creá una cuenta y apretá **New project**.
   Región: **South America (São Paulo)**, que es la más cercana. La contraseña que
   pide es de la base: guardala, pero el puente no la usa.
2. Cuando termine de crearse, andá a **Project Settings → API** (o al botón
   **Connect**) y anotá:
   - **Project URL** (`https://xxxxxxxx.supabase.co`)
   - **Publishable key** (o **anon public**). Es pública: solo deja leer el stock.

> No copies nunca la **secret** / **service_role** key: esa no se usa en ningún lado.

### 2. Instalar el puente en tu PC

1. Instalá Python desde <https://www.python.org/downloads/windows/> y marcá
   **"Add python.exe to PATH"** en la primera pantalla.
2. Copiá la carpeta `puente` a tu PC, por ejemplo a `C:\PuenteStock`.
3. Abrí **`PUENTE.bat`** (doble clic) y elegí **1 Instalar lo necesario**:
   - instala `pyodbc` (lo que permite leer SQL Server);
   - crea `config.ini`;
   - genera la **clave del puente** y te la muestra. Copiala para el paso 3.

### 3. Preparar Supabase

1. En Supabase andá a **SQL Editor → New query**.
2. Pegá todo el contenido de `supabase/stock_en_vivo.sql` (está en el repositorio).
3. En la **última línea**, reemplazá `PEGAR-AQUI-LA-CLAVE-DEL-PUENTE` por la clave
   del paso anterior (también está en `config.ini`, en `clave_puente`).
4. Apretá **Run**: tiene que decir **"Clave del puente guardada"**.

### 4. Completar `config.ini`

Se abre solo con el Bloc de notas al terminar el paso 2:

- **`conexion`**: el nombre del servidor SQL y de la base del sistema. Lo sabe
  quien mantiene el sistema, o está en su configuración.
- **`consulta`**: la consulta que trae el stock. Para encontrar dónde está, usá
  **2 Explorar la base** en `PUENTE.bat`: lista las tablas que parecen tener el
  stock, y si le escribís un código de artículo (por ejemplo `93248693`) te dice en
  qué tabla y columna aparece. Guarda todo en `explorar_resultado.txt`.
- **`url`** y **`clave_publica`**: los dos datos de Supabase del paso 1.

### 5. Probar y activar

1. **3 Probar la consulta**: muestra cuántos artículos de cada marca mandaría y los
   primeros 15. **No manda nada.** Revisá que los números coincidan con el sistema.
2. **4 Activar el puente**: hace una vuelta completa y, si sale bien, deja la
   tarea programada de Windows. Desde ahí arranca solo cada vez que entrás a Windows,
   y si se cierra por algo, en 5 minutos se vuelve a abrir.

### 6. Conectar la página

En `assets/app.js`, arriba de todo, en `vivo`, van la URL y la clave pública:

```js
vivo: {
  url: 'https://xxxxxxxx.supabase.co',
  clave: 'sb_publishable_...',
```

Las dos son públicas, así que no pasa nada si quedan en la página.

---

## Para el día a día

`PUENTE.bat` tiene todo:

| Opción | Para qué |
|---|---|
| 5 Desactivar | Frena el puente. La página queda con el último stock y avisa "Sin conexión". |
| 4 Activar | Lo vuelve a poner en marcha. |
| 6 Ver el registro | Las últimas líneas de `puente.log`: qué mandó y si hubo errores. |

**Para que funcione, tu PC tiene que estar prendida y con tu usuario de Windows
iniciado** (puede estar bloqueada). El puente corre con tu usuario, el mismo con el
que entrás al sistema.

## Si algo no anda

| Qué pasa | Qué hacer |
|---|---|
| La página dice "Sin conexión desde…" | La PC del puente está apagada, sin internet o con el puente desactivado. Mirá **6 Ver el registro**. |
| `Login failed` o `no se puede conectar` en el registro | Revisá `conexion` en `config.ini`. Si el sistema usa un usuario de SQL, poné `UID=usuario;PWD=clave` en lugar de `Trusted_Connection=yes`. |
| `Clave del puente incorrecta` | La clave de `config.ini` no es la que se corrió en Supabase. Repetí el paso 3 con la clave de `config.ini`. |
| `La consulta no devuelve las columnas` | La consulta tiene que tener `AS codigo`, `AS articulo`, `AS marca` y `AS stock`. |
| Falta una marca o sobra otra | En `[marcas]` de `config.ini` van los nombres con que el sistema escribe cada marca. |

## Seguridad

- `config.ini` tiene la clave del puente: queda **solo en tu PC** y no se sube a GitHub.
  Con esa clave se puede cambiar el stock que ve la página, nada más.
- Desde la página solo se puede **leer** el stock. Las tablas de Supabase no se
  pueden tocar directo desde internet.
- El sistema de facturación no queda expuesto a internet: el puente sale a
  Supabase, nadie entra a tu red.
