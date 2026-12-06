import {
  excluirItemEstoque,
  listarEstoquePaginado,
} from "../../services/estoque";
import { useCallback, useEffect, useState } from "react";

import { getSession } from "../../utils/auth";
import { handleApiError } from "../../utils/errorHandler";
import { listarProdutos } from "../../services/produtos";

// 12 divide certinho nas colunas da grade (1, 2, 3 e 4 por linha).
const PAGE_SIZE = 12;

/**
 * Hook: itens de estoque (paginados) de um produto + imagem do produto para os cards.
 *
 * A página é base 1 aqui (como o componente Pagination) e convertida para
 * base 0 na requisição. O back só devolve itens ativos.
 *
 * @param {object} options
 * @param {string|number} options.productId
 * @returns {object} Itens da página, paginação, busca filtrada e `refresh`.
 */
export function useStockItems({ productId } = {}) {
  const [items, setItems] = useState([]);
  const [productImage, setProductImage] = useState("");
  const [productName, setProductName] = useState("");
  //const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [totalElements, setTotalElements] = useState(0);
  const [reloadToken, setReloadToken] = useState(0);

  const refresh = useCallback(() => {
    setReloadToken((token) => token + 1);
  }, []);

  // Nome e imagem do produto: carregam uma vez, não dependem da página.
  useEffect(() => {
    let active = true;

    async function loadProduct() {
      if (!productId) return;

      try {
        const { usuarioId } = getSession();
        const productsResponse = await listarProdutos(usuarioId);

        if (!active) return;

        const products = Array.isArray(productsResponse.data)
          ? productsResponse.data
          : [];

        const product = products.find(
          (item) => String(item.id) === String(productId),
        );

        setProductImage(product?.imagemKey || "");
        setProductName(product?.nome || "");
      } catch (error) {
        if (!active) return;

        handleApiError(error, "Não foi possível carregar o produto.");
      }
    }

    void loadProduct();

    return () => {
      active = false;
    };
  }, [productId]);

  // Itens do estoque: recarregam quando muda a página ou após uma exclusão.
  useEffect(() => {
    let active = true;

    async function loadItems() {
      if (!productId) return;

      try {
        const { data } = await listarEstoquePaginado(productId, {
          page: page - 1,
          size: PAGE_SIZE,
        });

        if (!active) return;

        setItems(Array.isArray(data.content) ? data.content : []);
        setTotalPages(Math.max(1, data.totalPages ?? 1));
        setTotalElements(data.totalElements ?? 0);
      } catch (error) {
        if (!active) return;

        handleApiError(error, "Não foi possível carregar o estoque.");
        setItems([]);
        setTotalPages(1);
        setTotalElements(0);
      }
    }

    void loadItems();

    return () => {
      active = false;
    };
  }, [productId, page, reloadToken]);

  const remove = useCallback(
    async (itemId) => {
      const { status } = await excluirItemEstoque(itemId);

      if (status !== 204) {
        throw new Error("Exclusão sem confirmação do servidor.");
      }

      // Se era o único item da última página, volta uma página
      // para a tela não ficar vazia.
      if (items.length === 1 && page > 1) {
        setPage(page - 1);
      } else {
        refresh();
      }
    },
    [items.length, page, refresh],
  );

    const visibleItems = items.filter((item) => item?.seAtivo !== false);
  // const visibleItems = items
  //   .filter((item) => item?.seAtivo !== false)
  //   .filter((item) =>
  //     `${item.nome || ""} ${item.descricao || ""}`
  //       .toLowerCase()
  //       .includes(search.trim().toLowerCase()),
  //   );

  return {
    items: visibleItems,
    productImage,
    productName,
    //search,
    //setSearch,
    remove,
    refresh,
    page,
    setPage,
    totalPages,
    totalElements,
  };
}