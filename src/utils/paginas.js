const TAMANO_LOTE = 200; // máximo que entrega el servidor en las bandejas

/** Trae todas las páginas de una consulta (para filtrar por algo que el servidor no filtra). `pedir(page, size)`. */
export async function traerTodo(pedir) {
  const primera = await pedir(0, TAMANO_LOTE);
  let filas = primera?.content || [];
  for (let page = 1; page < (primera?.totalPages || 1); page += 1) {
    filas = filas.concat((await pedir(page, TAMANO_LOTE))?.content || []);
  }
  return filas;
}
