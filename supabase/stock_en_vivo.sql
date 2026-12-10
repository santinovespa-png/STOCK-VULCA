-- =====================================================================
--  STOCK VULCA - stock en vivo
--  Se pega entero en Supabase -> SQL Editor -> Run. Se puede correr mas
--  de una vez: no borra nada que ya este cargado.
--
--  Que arma:
--    stock_vivo    una fila por articulo, la manda el puente de la PC
--    stock_estado  version de los datos y ultima vez que el puente se conecto
--
--  Quien puede hacer que:
--    - La pagina (clave publica) SOLO puede leer, con stock_cambios().
--    - El puente puede escribir con stock_subir(), pero solo si manda la
--      "clave del puente", que se guarda aca adentro como hash (no se puede
--      leer desde afuera).
--    - Las tablas no se pueden leer ni tocar directo desde la web.
-- =====================================================================

create table if not exists public.stock_vivo (
  codigo        text not null,
  articulo      text not null,
  marca         text not null,
  stock         numeric,
  codigo_provee text,
  version       bigint not null,
  borrado       boolean not null default false,
  -- El codigo solo no alcanza: en los reportes hay codigos repetidos entre
  -- marcas (93248701 es una Goodyear y una Sportrak)
  primary key (codigo, articulo)
);

create table if not exists public.stock_estado (
  id              int primary key default 1 check (id = 1),
  version         bigint not null default 0,
  ultima_conexion timestamptz,   -- ultima vez que el puente leyo el sistema bien
  ultimo_cambio   timestamptz,   -- ultima vez que cambio algun numero
  clave_hash      text
);
insert into public.stock_estado (id) values (1) on conflict (id) do nothing;

-- Nadie entra directo a las tablas: todo pasa por las funciones de abajo
alter table public.stock_vivo   enable row level security;
alter table public.stock_estado enable row level security;
revoke all on public.stock_vivo, public.stock_estado from public, anon, authenticated;


-- ---------------------------------------------------------------------
-- La pagina pide los cambios desde la ultima version que tiene.
-- desde = 0 (o una version que no existe) -> manda todo el stock.
-- ---------------------------------------------------------------------
create or replace function public.stock_cambios(desde bigint default 0)
returns json
language plpgsql
stable
security definer
set search_path = public, pg_temp
as $$
declare
  e public.stock_estado;
  completo boolean;
begin
  select * into e from public.stock_estado where id = 1;
  completo := desde is null or desde <= 0 or desde > e.version;
  return json_build_object(
    'version',         e.version,
    'completo',        completo,
    'ultima_conexion', e.ultima_conexion,
    'ultimo_cambio',   e.ultimo_cambio,
    'ahora',           now(),
    'filas', coalesce((
      select json_agg(json_build_object(
               'codigo', s.codigo, 'marca', s.marca, 'articulo', s.articulo,
               'stock', s.stock, 'codigo_provee', s.codigo_provee,
               'borrado', s.borrado) order by s.codigo, s.articulo)
      from public.stock_vivo s
      where case when completo then not s.borrado else s.version > desde end
    ), '[]'::json)
  );
end;
$$;


-- ---------------------------------------------------------------------
-- El puente manda el stock completo. Solo se marcan como cambiadas las
-- filas que de verdad cambiaron; lo que ya no viene queda como borrado.
-- filas = null -> solo avisa "sigo conectado" (latido).
-- ---------------------------------------------------------------------
create or replace function public.stock_subir(clave text, filas jsonb default null)
returns json
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  e public.stock_estado;
  v bigint;
  n_cambios int := 0;
  n_borrados int := 0;
  n_filas int;
begin
  select * into e from public.stock_estado where id = 1 for update;
  if e.clave_hash is null or clave is null
     or encode(sha256(convert_to(clave, 'UTF8')), 'hex') <> e.clave_hash then
    raise exception 'Clave del puente incorrecta' using errcode = '28000';
  end if;

  if filas is null then
    update public.stock_estado set ultima_conexion = now() where id = 1;
    return json_build_object('version', e.version, 'cambios', 0, 'filas', null);
  end if;

  if jsonb_typeof(filas) <> 'array' or jsonb_array_length(filas) = 0 then
    -- Nunca se vacia el stock de golpe: si el sistema devolvio 0 filas es un error
    raise exception 'El puente mando el stock vacio: no se toca nada' using errcode = '22023';
  end if;

  drop table if exists _entrada;
  create temp table _entrada on commit drop as
    select distinct on (codigo, articulo) codigo, marca, articulo, stock, codigo_provee
    from (
      select nullif(trim(x.codigo), '') as codigo,
             coalesce(nullif(trim(x.marca), ''), '-') as marca,
             coalesce(trim(x.articulo), '') as articulo,
             x.stock,
             nullif(trim(x.codigo_provee), '') as codigo_provee
      from jsonb_to_recordset(filas)
           as x(codigo text, marca text, articulo text, stock numeric, codigo_provee text)
    ) t
    where codigo is not null
    order by codigo, articulo;
  select count(*) into n_filas from _entrada;
  if n_filas = 0 then
    raise exception 'Ninguna fila trae codigo: no se toca nada' using errcode = '22023';
  end if;

  v := e.version + 1;

  insert into public.stock_vivo as s (codigo, marca, articulo, stock, codigo_provee, version, borrado)
  select codigo, marca, articulo, stock, codigo_provee, v, false from _entrada
  on conflict (codigo, articulo) do update
    set marca = excluded.marca, stock = excluded.stock,
        codigo_provee = excluded.codigo_provee, version = v, borrado = false
    where (s.marca, s.stock, s.codigo_provee, s.borrado)
          is distinct from
          (excluded.marca, excluded.stock, excluded.codigo_provee, false);
  get diagnostics n_cambios = row_count;

  update public.stock_vivo s
     set borrado = true, version = v
   where not s.borrado
     and not exists (select 1 from _entrada en
                      where en.codigo = s.codigo and en.articulo = s.articulo);
  get diagnostics n_borrados = row_count;

  if n_cambios + n_borrados > 0 then
    update public.stock_estado
       set version = v, ultimo_cambio = now(), ultima_conexion = now()
     where id = 1;
  else
    update public.stock_estado set ultima_conexion = now() where id = 1;
    v := e.version;
  end if;

  return json_build_object('version', v, 'cambios', n_cambios, 'borrados', n_borrados,
                           'filas', n_filas);
end;
$$;


-- ---------------------------------------------------------------------
-- Guarda la clave del puente (solo desde este SQL Editor, nunca desde la web).
-- ---------------------------------------------------------------------
create or replace function public.stock_definir_clave(clave text)
returns text
language plpgsql
security definer
set search_path = public, pg_temp
as $$
begin
  if clave is null or length(clave) < 24 or clave like 'PEGAR%' then
    raise exception 'La clave tiene que tener al menos 24 caracteres (usa la que genera el puente)';
  end if;
  update public.stock_estado
     set clave_hash = encode(sha256(convert_to(clave, 'UTF8')), 'hex')
   where id = 1;
  return 'Clave del puente guardada';
end;
$$;

-- Permisos: Postgres y Supabase dan permiso de ejecutar a todos por defecto,
-- asi que primero se saca y despues se da solo lo justo.
revoke all on function public.stock_cambios(bigint)       from public, anon, authenticated;
revoke all on function public.stock_subir(text, jsonb)    from public, anon, authenticated;
revoke all on function public.stock_definir_clave(text)   from public, anon, authenticated;
grant execute on function public.stock_cambios(bigint)    to anon, authenticated;
grant execute on function public.stock_subir(text, jsonb) to anon;

-- ---------------------------------------------------------------------
-- ULTIMO PASO: reemplaza el texto de abajo por la clave que te mostro el
-- puente (python puente_stock.py generar-clave) y corre el script.
-- ---------------------------------------------------------------------
select public.stock_definir_clave('PEGAR-AQUI-LA-CLAVE-DEL-PUENTE');
