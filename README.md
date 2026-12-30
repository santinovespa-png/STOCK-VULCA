# STOCK VULCA — Consulta de cubiertas

Página web para que los vendedores consulten **stock y precios** de cubiertas
(GOODYEAR, SPORTRAK, ROADKING y KETER) desde la computadora o el celular.

El stock sale directamente del Excel que vos subís: **cambiás el Excel y la página
se actualiza sola**, sin tocar nada de código.

---

## 1. Actualizar el stock del día

**Desde la página, que es lo más cómodo:**

1. Sacá el reporte de stock como siempre y guardalo con el nombre que corresponda:

   | Reporte que subís | Nombre del archivo |
   |---|---|
   | Todas las marcas juntas (una hoja cada una) | `stock.xlsx` |
   | Solo Goodyear | `stock_goodyear.xlsx` |
   | Solo Sportrak | `stock_sportrak.xlsx` |
   | Solo Roadking | `stock_roadking.xlsx` |
   | Solo Keter | `stock_keter.xlsx` |

   Podés subir una marca sola: las otras quedan como estaban. Si el nombre del
   archivo ya dice la marca (`STOCK SPORTRAK 03-12.xlsx`), se renombra solo al
   subirlo. Y si subís el combinado `stock.xlsx` con una hoja por marca, GitHub lo
   separa solo en los archivos de arriba (`.github/separar_stock.py`), así
   nunca quedan dos archivos peleando por la misma marca. Si falta el stock de
   alguna marca, la página lo avisa con un cartel amarillo (menos Keter, que está en
   `stockOpcional` en `assets/app.js`).
2. Abajo de todo de la página, abrí **"Actualizar stock y precios"** y apretá el botón
   **SUBIR EL STOCK A GITHUB**: se abre GitHub justo en la carpeta correcta.
3. Arrastrá el archivo y apretá el botón verde **`Commit changes`**.
   (Al tener el mismo nombre, reemplaza el anterior.)
4. Esperá ~1 minuto y recargá. Arriba a la izquierda vas a ver la fecha y hora
   de la última actualización.

Hace falta estar con tu cuenta de GitHub. Y ese panel **solo lo ves vos**: los vendedores
ni siquiera lo tienen en la página, porque está detrás de la contraseña
(mirá "Modo administrador", más abajo).

**Para probar antes de subir:** en esa misma sección, abajo, podés elegir un archivo de tu
computadora —el stock o una lista de precios, se da cuenta sola de cuál es— y ver cómo
queda. Si es una lista de precios, la prueba sobre el stock publicado y te dice cuántas
medidas quedarían con precio. Se lee solo en tu navegador, la página te avisa con un cartel
azul que es una prueba, y el botón **Volver al publicado** te saca de ahí. Lo que ven los
vendedores no cambia hasta que subís el archivo.

> La página siempre pide la versión más nueva del archivo, así que el vendedor no
> necesita borrar caché ni nada por el estilo.

---

## 2. Cómo tiene que estar armado el Excel

Es **el mismo formato del reporte que ya usás**: una hoja por marca y, en cada hoja,
una fila por artículo.

| Código | Marca | Artículo | Total |
|---|---|---|---|
| 93247357 | GOODYEAR | 175/65R14 ASSURANCE MAXLIFE 86H XL | 547 |

Los títulos van en la primera fila con datos; si arriba hay filas en blanco o un título
suelto, no molesta.

- **El nombre de la hoja es la marca.** Sirven tanto los nombres completos
  (`GOODYEAR`, `SPORTRAK`, `ROADKING`, `KETER`) como las abreviaturas `GY`, `SP`, `RK` y `KT`.
  Por eso las Kelly, que están dentro de la hoja GOODYEAR, aparecen como GOODYEAR
  y el nombre "KELLY" queda en el diseño.
- La columna del artículo (`Artículo` o `DENOMINACION`) trae **medida y diseño juntos**:
  la página los separa sola.
  `175/65R14 ASSURANCE MAXLIFE 86H XL` → medida **175/65 R14** + diseño **ASSURANCE MAXLIFE 86H XL**.
  Reconoce todos los formatos: `205/55ZR16`, `225/75R16C`, `205R16C`, `295/80R22.5`,
  `LT245/70R16`, `P225/70R15`, `31X10.50R15LT`, `7.50-16`, `16.9-24`.
  Si un renglón no tiene medida (las cámaras, por ejemplo), muestra el texto completo.
- Si además viene una columna `Diseño` (pasó el 30/12/2026), no molesta: trae solo la familia
  (`ASSURANCE`), así que manda el artículo, que trae el nombre completo (`ASSURANCE MAXLIFE`).
  De ese nombre dependen la foto, la búsqueda y parte de los precios.
- La columna de stock puede llamarse `Total`, `Stock`, `CANTIDAD`, `UNIDADES` o como la
  sucursal (`CENTRAL-AUTOVIA`). Si tiene otro nombre, igual toma la última columna de números.
- La columna de código sirve para traer el precio (ver más abajo). Conviene que venga, pero
  si el reporte sale sin ella la página recupera el código por el nombre del artículo.
- Las hojas cuyo nombre empieza con `_` (guión bajo) no se leen.

### Tope de 20 unidades

Si una medida tiene más de 20 cubiertas, en la web dice **20 u.** igual.
Ejemplo: 253 en el Excel → el vendedor ve `20 u.`.
Las que tienen 20 o menos se muestran con el número real (17, 11, 8…).
Para cambiar ese tope, está en `assets/app.js`, línea `topeStock: 20`.

### Precios

Los precios **no** van en el archivo de stock: van en dos archivos aparte, que son las
listas de Goodyear tal como vienen, sin tocarles nada:

| Archivo en `data/` | Qué es |
|---|---|
| `precios_ruta.xlsx` | Lista Consumer **RUTA** |
| `precios_mdp.xlsx` | Lista Consumer **MDP** |

Cuando Goodyear manda listas nuevas, las renombrás así y las subís a la carpeta `data`
igual que el stock. No hay que combinarlas ni copiar nada a mano: abajo de la página,
en **"Actualizar stock y precios"**, está el botón **SUBIR LOS PRECIOS**, que abre GitHub
en la carpeta correcta. Podés arrastrar los dos archivos juntos.

**Subí siempre las dos listas.** Si cambiás solo una, las fichas quedan con el precio RUTA
de una lista y el MDP de otra.

**No hace falta renombrarlas a mano.** Cada vez que entra un archivo a `data`, GitHub lo
renombra solo mirando si el nombre dice STOCK, RUTA o MDP
(`.github/workflows/renombrar-archivos.yml`). Así podés arrastrar la lista tal como la
manda Goodyear, `LISTA CONSUMER RUTA NOV 26.xlsx` y todo. Tarda unos segundos y queda un
commit de `github-actions` avisando qué renombró.

Dos cosas que el automatismo **no** hace, a propósito: si subís dos archivos que apuntan al
mismo destino (por ejemplo dos stock juntos) no toca ninguno, y si el nombre no dice ninguna
de esas tres palabras lo deja como está. Para sacarlo, se borra ese archivo `.yml`.

**Cómo se junta cada precio con su medida:** por el **código**, nunca por el nombre ni por
la medida. Hay dos códigos en juego:

- el de la lista de Goodyear (`CÓDIGO`, tipo 110372), que es el de proveedor;
- el que trae hoy el reporte de stock (`Código`, tipo 93247357), que es el interno.

El archivo **`data/codigos.csv`** une los dos. Salió del reporte de octubre, que traía las
dos columnas en la misma fila, así que cada par es dato real y no una suposición. Si algún
día el reporte vuelve a traer la columna `Código Provee`, la página la usa directo y el
puente deja de hacer falta: no hay que cambiar nada.

**Si el stock viene sin la columna Código** (pasó el 23/12/2026: el reporte trajo solo
`Marca | Artículo | Stock`), la página busca el nombre del artículo en la tercera columna de
`data/codigos.csv` y de ahí saca el código. El nombre tiene que ser idéntico. Si el artículo
es nuevo y no está en ese archivo, se cruza con la lista por medida + diseño. Un renglón de
`codigos.csv` puede tener vacío el código de proveedor: sirve igual para recuperar el código.

Antes de mostrar un precio se controla que la medida de la lista sea la misma que la del
stock. Y si dos cubiertas distintas terminan apuntando al mismo renglón de la lista (el reporte
a veces repite el código de proveedor), lo lleva **solo la que se llama igual que en la lista**.
Si ninguna coincide, ninguna lleva precio: es preferible que falte antes que mostrar uno equivocado.

La fecha de vigencia de la lista (`VIGENCIA 13/10/26`) sale sola y se muestra arriba,
al lado de la fecha del stock.

**Cuando el código no coincide:** a veces la misma cubierta tiene un código en el stock
y otro en la lista (código viejo y nuevo). Esos casos se conectan a mano en
`assets/app.js`, en la lista `equivalencias`, que hoy tiene, entre otros:

```
'118403': '141066',   // 205/45R17 EAGLE TOURING
'110842': '108303',   // 215/45R16 EFFICIENTGRIP PERFORMANCE
'117861': '142517'    // 225/45R17 EAGLE SPORT 2
```

A la izquierda el código del stock, a la derecha el de la lista. Hay ocho más, de cubiertas
que Goodyear renumeró en la lista de noviembre 2026 (la misma medida y el mismo diseño
pasaron de un código a otro). Si aparece otro caso, pasámelo y lo agrego; ahí también se
controla que la medida coincida, así que no se pueden conectar mal dos cubiertas distintas.

**Dos cubiertas que se cobran igual:** si la lista trae un solo renglón para las dos, van en
`mismoPrecio`, también en `assets/app.js`. Hoy está la 215/65R16 WRANGLER FORTITUDE HT
102H XL, que lleva el precio de la 98H SL. Si algún día la lista la trae con su propio
renglón, manda ese.

Ojo con esto: cuando Goodyear saca un producto de la lista, esa medida pasa a decir
"Precio a confirmar". No es un error de la página, es que ya no tiene precio de lista.

### Precios de Sportrak y descuentos

Sportrak, Roadking y Keter mandan las listas en **PDF**, no en Excel, y sin columna de código.
Esas las cargo yo: me pasás los PDF y las actualizo.

Sportrak manda las listas en **PDF**, no en Excel, y sin columna de código. Por eso van en
un archivo aparte, `data/precios_sportrak.csv`, que armo yo con los dos PDF (RUTA y MDP):

```
MEDIDA,DISENO,RUTA,MDP,VIGENCIA
165/70 R13,SP716,73000,75400,11/11/26
```

Se cruza con el stock por **medida + código de diseño** (SP716, SP786...), que es lo único
que traen esas listas. Cuando te llegue la lista nueva, pasame los dos PDF y lo actualizo.
Si cambia un precio suelto, el `.csv` se puede editar directo en GitHub.

**Los descuentos.** En cada ficha de Sportrak y de Keter el vendedor elige con qué descuento quiere ver
el precio: **Lista** (sin descuento, es lo que aparece al principio), **6+5+5** o **6+5**.

Se aplican **uno atrás del otro, no sumados**: 6+5+5 sobre $ 73.000 da $ 61.930
(73.000 − 6% = 68.620, − 5% = 65.189, − 5% = 61.930), y no $ 61.320 que sería restar 16%
de una. El precio que se copia sale ya con el descuento elegido, y mientras hay un descuento
puesto la etiqueta del bloque lo dice (`RUTA -6+5+5`), para que no haya confusión.

El descuento es **por ficha**: elegirlo en una medida no cambia las demás. Goodyear no lleva
descuentos, así que esas fichas no muestran los botones. Para cambiar los porcentajes o
agregar otra opción, está en `assets/app.js`, en `descuentos`.

### Precios de Keter

Funciona igual que Sportrak: RUTA y MDP, y los mismos descuentos encadenados. Los precios van
en `data/precios_keter.csv`:

```
MEDIDA,DISENO,RUTA,MDP,VIGENCIA
LT215/75 R15,HYPERTRAX,206200,214800,23/12/2026
```

Se cruza con el stock por **medida + diseño**, y solo con las cubiertas de la marca KETER. Da
lo mismo si el reporte escribe la medida con `LT` o sin `LT`, y `31*10.50` o `31X10.50`.

**No subas las listas de Keter a `data`:** `precios_ruta.xlsx` y `precios_mdp.xlsx` son solo de
Goodyear. Si el nombre dice KETER, HYPERTRAX, SPORTRAK o ROADKING, el renombrado automático no
las toca, para que no pisen los precios de Goodyear.

### Precios de Roadking y condiciones de pago

Roadking también manda la lista en **PDF**, y no tiene RUTA y MDP: tiene **tres precios
según la condición de pago**. Van en `data/precios_roadking.csv`:

```
MEDIDA,DISENO,CONTADO,D60,D90,VIGENCIA
165/70 R13,ARGOS AX5,61800,64600,67000,27/11/2026
```

En la ficha aparecen los tres bloques, cada uno con su color y su botón de WhatsApp:
**CONTADO** (amarillo), **0/60** (negro) y **0/90** (gris). El vendedor toca el que
corresponde y manda solo ese precio.

Se cruza con el stock por **medida + modelo** (ARGOS AX5 / ARGOS AT08), porque esa lista
tampoco trae código. Hoy cruzan las 9 medidas que hay en stock.

Qué precios tiene cada marca está en `assets/app.js`, en `tiposDePrecio`: ahí se cambian
las etiquetas o se agrega una condición nueva, y la ficha se arma sola con la cantidad de
bloques que haga falta.

**Las vigencias.** Arriba, al lado de la fecha del stock, se muestran las de las listas.
Si coinciden va una sola fecha; si no, agrupadas: `Precios GY 12/11/26 · SP/RK 27/11/26`.

**Por qué algunas medidas dicen "Precio a confirmar":**

- No están en la lista Consumer: camión y ómnibus (22.5", 17.5"), agrícolas y cámaras.
- Son productos que no figuran en la lista con su código (modelos viejos o discontinuados).
- SPORTRAK, ROADKING y KETER: la medida o el diseño no figura en su lista.
- Son productos nuevos, que no están en `data/codigos.csv` ni coinciden en medida y diseño
  con un renglón de la lista. Pasame un reporte con
  la columna `Código Provee` y se resuelven solos.
- Dos productos distintos apuntan al mismo renglón de la lista. Ahí lleva precio solo el que se
  llama igual que en la lista; el otro queda a confirmar, para no mostrar uno equivocado.

A cualquiera de esas le podés cargar el precio a mano desde la ficha, con las condiciones de
pago que quieras (mirá "Precios cargados a mano desde la página", acá abajo).

Los precios se muestran redondeados al peso (la lista trae decimales).

### Precios cargados a mano desde la página

Las medidas que no están en ninguna lista —camión y ómnibus (22.5", 17.5"), agrícolas,
cámaras, discontinuados— se pueden cargar **desde la misma página**, sin tocar archivos
ni código. También sirve para corregir una medida que sí está en la lista.

Lo ves solo vos, en **modo administrador**: abajo de cada ficha aparece el botón
**CARGAR PRECIO** (o **EDITAR PRECIOS**, si esa medida ya tiene).

1. Buscá la medida y tocá ese botón.
2. Poné el **nombre de cada condición de pago y su precio**. Arriba hay tres combinaciones
   listas para no escribirlas a mano: `RUTA + MDP`, `Contado + 0/60 + 0/90` y
   `Un solo precio`. Con **+ Agregar condición de pago** llegás hasta **6**, y con la **×**
   sacás las que no uses. El nombre lo elegís vos: CONTADO, 0/30, 0/60, 0/90, 30/60/90…
3. **Guardar**: la ficha ya muestra esos precios, cada uno con su color y su botón de
   WhatsApp, igual que los de la lista. Los descuentos de Sportrak se siguen aplicando.
4. Por ahora están **solo en ese equipo** (la ficha dice `SIN PUBLICAR`). Cuando terminaste
   de cargar todas, tocá **Publicar para todos**, en el cartel de la medida o en el panel de
   abajo. Si el panel dice **Conectado** (ver más abajo), se sube solo y el cartelito
   `SIN PUBLICAR` se va al toque; los vendedores lo ven un minuto después, cuando GitHub
   termina de publicar la página. Si no está conectado, se baja
   **`data/precios_manuales.csv`** y se abre GitHub para arrastrarlo, igual que el stock:
   esperá uno o dos minutos y recargá.

> **Si ya lo bajaste antes**, el navegador guarda el segundo con otro nombre:
> `precios_manuales (1).csv`. Subilo igual, no le cambies nada: GitHub le deja el nombre
> bueno solo y borra las copias viejas
> (`.github/workflows/renombrar-archivos.yml`), igual que con el stock. Tarda unos segundos
> y queda un commit de `github-actions` avisando qué acomodó.

El archivo que se baja trae **todos** los precios cargados a mano, los que ya estaban
publicados y los nuevos, así que subirlo nunca borra lo de nadie. Formato:

```
CODIGO,MARCA,MEDIDA,DISENO,CONDICION,PRECIO,FECHA
93234022,GOODYEAR,295/80 R22.5,G686 MSS/ MSS PLUS 152/148K,CONTADO,1250000,18/12/2026
93234022,GOODYEAR,295/80 R22.5,G686 MSS/ MSS PLUS 152/148K,0/60,1320000,18/12/2026
93234022,GOODYEAR,295/80 R22.5,G686 MSS/ MSS PLUS 152/148K,0/90,1390000,18/12/2026
```

Un renglón por condición de pago. Se puede editar a mano en GitHub si querés tocar un
precio suelto. Se cruza con el stock por **código** y, si ese código cambiara alguna vez,
por **marca + medida + diseño**, así el precio no se pierde. Hay códigos internos repetidos
entre marcas: si el código coincide pero la marca y la medida son otras, el precio no se usa.

Para sacarle a una medida los precios cargados a mano y que vuelva a usar la lista, entrá a
la ficha y tocá **Volver al precio de lista** (si estaba publicado, acordate de publicar de
nuevo para que también se le saque al resto).

Estos precios **mandan sobre los de la lista**: si una medida tiene precio cargado a mano,
la ficha muestra ese y no el de Goodyear. Si querés volver atrás, es el botón de arriba.

#### Que se suban solos, sin pasar por GitHub

Bajar el archivo y arrastrarlo a GitHub desde el celular es incómodo y se presta a
confusión (es fácil recargar antes de que GitHub termine y creer que no se subió). Para
evitarlo, la página puede escribir el archivo en el repositorio **sola**, con un permiso de
GitHub que se carga **una vez** y queda guardado en ese equipo.

En el panel de administrador, **Subir los precios sin pasar por GitHub** → **Conectar con
GitHub**. Ahí están los pasos; en resumen, en
`github.com/settings/personal-access-tokens/new`:

| Campo | Qué poner |
| --- | --- |
| Token name | `Stock Vulca` |
| Expiration | el plazo más largo que ofrezca (vencido, hay que rehacerlo) |
| Repository access | *Only select repositories* → `STOCK-VULCA` |
| Permissions → Repository permissions → **Contents** | **Read and write** |

GitHub muestra una tira que arranca con `github_pat_` **una sola vez**: se pega en la
página y se aprieta **Guardar y probar**. La página comprueba contra GitHub que el permiso
sirva y que alcance para escribir; si solo deja leer, o no incluye el repositorio, lo avisa
y no lo guarda.

Desde ahí, **Publicar para todos** hace todo solo: lee el archivo que está publicado, le
escribe encima el nuevo y deja un commit *"Precios cargados a mano desde la pagina"*. No se
baja nada ni se abre GitHub, y la ficha deja de decir `SIN PUBLICAR` en el momento. Si
alguien cambió el archivo justo en el medio, lo vuelve a pedir y lo reintenta solo.

Qué saber:

- El permiso queda **solo en ese equipo** (en el `localStorage` del navegador), igual que la
  contraseña de administrador. **No está en el repositorio ni viaja con la página**: ningún
  vendedor lo ve ni lo puede usar.
- Si se pierde o se presta el celular, se borra en `github.com/settings/personal-access-tokens`
  y deja de servir al instante. En la página, **Olvidar el permiso** lo saca de ese equipo.
- Mientras no esté conectado, o si GitHub no contesta, sigue andando el camino de siempre:
  el botón **Bajar el archivo y subirlo a mano**, que aparece al lado de Publicar.
- Nunca escribas ese permiso en un archivo del repositorio: es público.

---

## 3. Modo administrador

Para que ningún vendedor cambie un precio —ni por error ni de curioso—, **todo lo que
modifica datos está detrás de una contraseña**: el botón de cargar precios de cada ficha y
el panel **"Actualizar stock y precios"** de abajo de todo. Sin la contraseña, la página se
ve exactamente como siempre, pero sin nada para tocar.

**Cómo entrás:**

- **Cinco toques seguidos** en el logo **STOCK VULCA** de arriba a la izquierda, o
- abrí la página con **`#admin`** al final de la dirección:
  `https://santinovespa-png.github.io/STOCK-VULCA/#admin`

Escribís la contraseña y listo. **La contraseña no se escribe acá**: este archivo se ve
igual que la página, así que ponerla en el README sería lo mismo que no tener candado. La
tenés aparte; si no te acordás, poné una nueva con el botón de abajo. Queda recordada en
ese equipo hasta que toques **Salir**, así que la ponés una sola vez en tu celular y en tu
compu. Mientras estás adentro, arriba a la derecha se ve un cartelito amarillo
**MODO ADMIN · SALIR** para volver a cerrar.

**Para cambiarla:** entrá en modo administrador, abajo de todo en **"Actualizar stock y
precios"** → **"Modo administrador"** → **Cambiar la contraseña**. Te pide la nueva, te
calcula la línea y te la deja copiada; pegala en `assets/app.js`, dentro de `admin:`, en
lugar de la que empieza con `hash:`, y subí el cambio. Recién ahí empieza a valer, y todos
los equipos vuelven a pedir la contraseña nueva.

> La contraseña **no** se guarda en el código: va su huella (SHA-256), que no se puede dar
> vuelta leyéndola. Pero el repositorio es público, así que esa huella la puede ver
> cualquiera y, con una contraseña corta o fácil de adivinar, probarla hasta acertar.
> Por eso: **usá una contraseña larga y que no uses en ningún otro lado**, y no la escribas
> en ningún archivo del repositorio.
>
> Esto es una tranca para que nadie toque de más, no una caja fuerte. Lo que de verdad
> protege los archivos es tu cuenta de GitHub: sin ella, el que saltee el candado puede
> cargar precios en su propia pantalla, pero no puede publicarlos ni cambiarle nada
> a nadie.

---

## 4. Cómo busca el vendedor

Escribe en el buscador y los resultados aparecen al instante. Da lo mismo cómo
escriba la medida:

- `17565` → encuentra 175/65 R14
- `175/65`, `175 65 14`, `175-65-14`, `175/65 r14` → lo mismo
- También busca por diseño (`maxlife`, `wrangler`, `kelly`) o por marca (`roadking`)
- Se pueden combinar: `17565 goodyear`

Además tiene filtro por marca, botón **"Solo con stock"** y orden (medida, marca,
stock o precio).

**Los dos precios se distinguen por color:**
**RUTA = bloque amarillo** · **MDP = bloque negro**, cada uno con su etiqueta.

### Mandar un precio por WhatsApp

Cada precio es un atajo a WhatsApp. Tocando el bloque se manda **solo ese precio**, con el
texto en este orden: **marca, medida, diseño** y, abajo, **la condición de pago con su
precio**. Va la condición porque el precio depende de ella: sin eso, el cliente recibe un
número suelto.

- Goodyear, bloque amarillo → `GOODYEAR 175/65 R14 ASSURANCE MAXLIFE 86H XL $ 98.193`
- Goodyear, bloque negro → lo mismo con el precio MDP

  **RUTA** y **MDP** no se nombran en el mensaje: son nuestras dos listas, no condiciones de
  pago, y al cliente no le dicen nada. Si alguna vez querés que sí aparezcan, se sacan de
  `tiposSinNombrar` en `assets/app.js`.

- Roadking o una medida con condiciones cargadas a mano, tocando el bloque de 0/60:

  ```
  SPORTRAK 295/80 R22.5 SP398 STEER 152/149 K
  0/60: $ 524.000
  ```

**Con foto.** Las cubiertas Sportrak tienen la foto de su diseño en `assets/cubiertas/`
(`SP716.jpg`, `SP786.jpg`...). SP708, SP716, SP726, SP758 y SP778 son las fotos nuevas de
diciembre 2026; el resto están recortadas de los dos posters de Sportrak. Cuando el diseño
tiene foto, al tocar el precio aparece un cartelito para elegir **Precio + foto** o
**Solo el precio**.

Con foto usa el menú de compartir del celular, donde el vendedor elige WhatsApp y el
contacto. En una computadora, que no puede compartir archivos así, el botón pasa a decir
**Bajar la foto**: la descarga y deja el precio copiado para adjuntarlo a mano. Si el diseño
no tiene foto, tocar el precio va derecho a WhatsApp como siempre.

Para agregar fotos de otros diseños, se ponen en esa carpeta con el nombre del código
(`SP778.jpg`) y se agregan a la lista `fotos.disenos` en `assets/app.js`.

### Foto de cada medida

Cada ficha tiene a la derecha un recuadro **+ FOTO**. Tocándolo se elige una foto (en el
celular también se puede sacar en el momento) y queda en la ficha. Desde ahí, al tocar un
precio aparece el cartelito para mandarlo **con la foto o solo el precio**.

- La foto se achica sola (1200 px, JPG) para que pese poco al mandarla.
- Tocando la foto de la ficha se ve grande y se puede **cambiar** o **quitar**.
- Si la medida no tiene foto propia pero su diseño sí (Sportrak), se ve la del diseño;
  cargando una propia, esa medida pasa a usar la suya.

**Para que la vean todos.** Al cargarla, la foto queda guardada **solo en ese celular o
computadora**. Para que la vean todos los vendedores, en el cartel de la foto está
**Publicar para todos**: baja la foto con el nombre justo (el código del stock, por ejemplo
`93250654.jpg`) y abre GitHub en la carpeta `assets/fotos/`. Se arrastra ese archivo, sin
cambiarle el nombre, y se aprieta **Commit changes**. Como el stock, hace falta la cuenta
de GitHub; los vendedores pueden cargar fotos en su equipo pero no publicarlas.

Para sacar una foto publicada, se borra el archivo de `assets/fotos/` en GitHub.

De esta manera el cliente nunca recibe los dos precios juntos. El precio además queda
**copiado**, por si lo quieren pegar en otro lado, y el bloque avisa **✓ COPIADO** por un
segundo.

En la computadora abre WhatsApp Web en otra pestaña; si no están con la sesión iniciada,
el precio igual quedó copiado. Para volver a que solo copie, sin abrir WhatsApp, está en
`assets/app.js`, en `whatsapp: true`.

---

## 5. Publicar la página (GitHub Pages)

Una sola vez:

1. En el repositorio: **`Settings`** → menú izquierdo **`Pages`**.
2. En *Source* elegí **`Deploy from a branch`**.
3. En *Branch* elegí la rama donde está el código y la carpeta **`/ (root)`** → **`Save`**.
4. A los 1–2 minutos queda publicada en:
   **https://santinovespa-png.github.io/STOCK-VULCA/**

> El repositorio tiene que ser **público** para usar GitHub Pages con la cuenta gratuita.
> Si querés que no aparezca en Google, ya viene con la etiqueta `noindex`; de todos modos,
> cualquiera con el link puede verla.

---

## 6. Archivos del proyecto

```
index.html          La página
assets/styles.css   Diseño (colores Goodyear: amarillo #ffd100 y negro)
assets/app.js       Lectura del Excel + buscador
assets/fotos/       Fotos de cada medida, con el código del stock (93250654.jpg)
assets/cubiertas/   Fotos de los diseños Sportrak (SP716.jpg...)
data/stock_goodyear.xlsx  ← stock de Goodyear   ┐ se reemplazan todos los días,
data/stock_sportrak.xlsx  ← stock de Sportrak   ├ juntos o de a uno
data/stock_roadking.xlsx  ← stock de Roadking   ┘
data/stock.xlsx         ← las 3 juntas: si lo subís, se separa solo en los de arriba
data/precios_ruta.xlsx  ← lista RUTA, se reemplaza cuando cambian los precios
data/precios_mdp.xlsx   ← lista MDP, idem
data/codigos.csv        ← puente entre el código del stock y el de la lista de precios
data/precios_sportrak.csv ← precios Sportrak, sacados de sus PDF
data/precios_roadking.csv ← precios Roadking por condición de pago, de su PDF
data/precios_manuales.csv ← precios cargados a mano desde la página (camión, agrícolas…)
```

- Para cambiar el título de arriba, editá `index.html` (busque `STOCK VULCA`).
- Para cambiar colores, editá las variables del principio de `assets/styles.css`.
- Si en vez de Excel preferís CSV, subí `data/stock.csv` con las mismas columnas:
  si no encuentra el `.xlsx`, lo usa como alternativa.

---

## 7. Si algo no anda

| Qué pasa | Por qué |
|---|---|
| Dice *"No se pudo cargar el stock"* | No hay ningún archivo de stock en `data/`, o abriste el `index.html` haciendo doble clic en la PC (hay que entrar por el link de GitHub Pages). |
| Sale *"Sin resultados"* | Probá con menos números (`175` en vez de `175/65R14`). |
| Una medida no aparece | Fijate que esa fila tenga algo escrito en la columna del artículo. |
| Una medida dice *"Precio a confirmar"* | Su código no está en la lista de precios. Podés cargárselo a mano desde la ficha: mirá "Precios cargados a mano desde la página". |
| No veo el botón de cargar precios | Estás fuera del modo administrador. Cinco toques en el logo y poné la contraseña. |
| Cargué precios y la ficha sigue diciendo *SIN PUBLICAR* | Si publicás bajando el archivo, GitHub tarda uno o dos minutos (primero le acomoda el nombre, después republica la página): esperá y recargá. Conectando el permiso de GitHub se va al toque; mirá "Que se suban solos, sin pasar por GitHub". |
| Al publicar dice que el permiso no sirve | Se venció o lo borraste en GitHub. Hacé uno nuevo y volvé a conectarlo; mientras tanto, usá *Bajar el archivo y subirlo a mano*. |
| No se actualizó | Esperá 1 minuto (GitHub tarda en publicar) y recargá. |

Para probar un Excel antes de subirlo, al pie de la página está
**"Probar con un Excel de mi PC"**: lo lee solo en tu navegador, no lo sube a ningún lado.
