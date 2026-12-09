/**
 * Agrupa itens de estoque por produto, formato usado pelo formulário de
 * agendamento (`{ produtoId, nome, itens: [...] }`).
 *
 * @param {object[]} items Itens retornados por `/estoque/agendamento/{id}`.
 * @returns {Array<{produtoId: string|number, nome: string, itens: object[]}>}
 */
export function groupStockByProduct(items = [], products = []) {
  const productByItem = new Map(
    products.flatMap((product) =>
      (product.itens ?? []).map((item) => [String(item.id), product]),
    ),
  );
  return items.reduce((groups, item) => {
    const product = productByItem.get(String(item.id));
    const produtoId = item.produtoId ?? item.produto?.id ?? product?.id;
    const productName =
      item.nomeProduto ?? item.produto?.nome ?? product?.nome ?? "Produto";
    if (produtoId == null)
      throw new Error(
        "Não foi possível identificar o produto de um material vinculado.",
      );

    const group = groups.find(
      (candidate) => String(candidate.produtoId) === String(produtoId),
    );

    if (group) {
      group.itens.push(item);
    } else {
      groups.push({ produtoId, nome: productName, itens: [item] });
    }

    return groups;
  }, []);
}

/**
 * Soma dos valores unitários de um grupo de materiais.
 *
 * @param {{itens: Array<{valorUnitario?: number}>}} material
 * @returns {number}
 */
export function sumMaterialValue(material) {
  return material.itens.reduce(
    (total, item) => total + (item.valorUnitario ?? 0),
    0,
  );
}

/**
 * Ids de todos os itens selecionados, para association em lote.
 *
 * @param {Array<{itens: Array<{id: string|number}>}>} materials
 * @returns {Array<string|number>}
 */
export function flattenMaterialItemIds(materials) {
  return materials.flatMap((material) => material.itens.map((item) => item.id));
}
