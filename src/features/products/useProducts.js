import { useCallback, useEffect, useMemo, useState } from "react";
import { useSearchParams } from "react-router-dom";

import {
  ALL_CATEGORIES,
  PRODUCT_FILTER_PARAMS,
} from "../../constants/products";
import {
  listarCategorias,
  listarProdutosPaginado,
} from "../../services/produtos";
import { handleApiError } from "../../utils/errorHandler";

// 12 divide certinho nas colunas da grade (1, 2, 3 e 4 por linha).
const PAGE_SIZE = 12;

/**
 * Hook: lista paginada de produtos + categorias com busca e filtro por categoria.
 *
 * Busca e categoria são lidas da query string (`?pesquisa=` e `?categoria=`),
 * então os filtros sobrevivem a recarregar a página (F5) e ficam contidos em
 * links compartilháveis. Valores padrão são omitidos da URL para mantê-la limpa.
 *
 * A busca, o filtro e a paginação são feitos no back-end: a página é base 1
 * aqui (como o componente Pagination) e convertida para base 0 na requisição.
 *
 * @param {object} [options]
 * @param {string} [options.usuarioId]
 * @returns {object} Produtos da página, categorias, paginação e setters.
 */
export function useProducts({ usuarioId } = {}) {
  const [searchParams, setSearchParams] = useSearchParams();
  const [products, setProducts] = useState([]);
  const [categories, setCategories] = useState([]);
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [totalElements, setTotalElements] = useState(0);

  const search = searchParams.get(PRODUCT_FILTER_PARAMS.search) ?? "";
  const requestedCategoryId =
    searchParams.get(PRODUCT_FILTER_PARAMS.category) ?? ALL_CATEGORIES;

  // Categorias: carregam uma vez, não dependem de página nem de filtro.
  useEffect(() => {
    let active = true;

    async function loadCategories() {
      try {
        const response = await listarCategorias(usuarioId);

        if (!active) return;

        setCategories(Array.isArray(response.data) ? response.data : []);
      } catch (error) {
        if (!active) return;

        handleApiError(error, "Não foi possível carregar as categorias.");
        setCategories([]);
      }
    }

    void loadCategories();

    return () => {
      active = false;
    };
  }, [usuarioId]);

  const categoryId = useMemo(() => {
    if (requestedCategoryId === ALL_CATEGORIES) return ALL_CATEGORIES;

    // Enquanto as categorias não chegam, o filtro da URL é respeitado.
    if (categories.length === 0) return requestedCategoryId;

    const exists = categories.some(
      (category) => String(category.id) === requestedCategoryId,
    );

    return exists ? requestedCategoryId : ALL_CATEGORIES;
  }, [categories, requestedCategoryId]);

  // Categoria que não existe mais não pode deixar a listagem vazia sem explicação.
  useEffect(() => {
    if (
      requestedCategoryId === ALL_CATEGORIES ||
      categoryId !== ALL_CATEGORIES
    ) {
      return;
    }

    setSearchParams(
      (prev) => {
        const next = new URLSearchParams(prev);
        next.delete(PRODUCT_FILTER_PARAMS.category);
        return next;
      },
      { replace: true },
    );
  }, [categoryId, requestedCategoryId, setSearchParams]);

  // Produtos: recarregam quando muda a página, a busca ou a categoria.
  useEffect(() => {
    let active = true;

    async function loadProducts() {
      try {
        const { data } = await listarProdutosPaginado(usuarioId, {
          page: page - 1,
          size: PAGE_SIZE,
          busca: search.trim() || undefined,
          categoriaId: categoryId === ALL_CATEGORIES ? undefined : categoryId,
        });

        if (!active) return;

        setProducts(Array.isArray(data.content) ? data.content : []);
        setTotalPages(Math.max(1, data.totalPages ?? 1));
        setTotalElements(data.totalElements ?? 0);
      } catch (error) {
        if (!active) return;

        handleApiError(error, "Não foi possível carregar os produtos.");
        setProducts([]);
        setTotalPages(1);
        setTotalElements(0);
      }
    }

    void loadProducts();

    return () => {
      active = false;
    };
  }, [usuarioId, page, search, categoryId]);

  const setSearch = useCallback(
    (value) => {
      setPage(1);
      setSearchParams(
        (prev) => {
          const next = new URLSearchParams(prev);
          const term = String(value ?? "");

          if (term) next.set(PRODUCT_FILTER_PARAMS.search, term);
          else next.delete(PRODUCT_FILTER_PARAMS.search);

          return next;
        },
        { replace: true },
      );
    },
    [setSearchParams],
  );

  const setCategoryId = useCallback(
    (value) => {
      setPage(1);
      setSearchParams(
        (prev) => {
          const next = new URLSearchParams(prev);
          const category = String(value ?? ALL_CATEGORIES);

          if (category === ALL_CATEGORIES) {
            next.delete(PRODUCT_FILTER_PARAMS.category);
          } else {
            next.set(PRODUCT_FILTER_PARAMS.category, category);
          }

          return next;
        },
        { replace: true },
      );
    },
    [setSearchParams],
  );

  return {
    products,
    categories,
    search,
    setSearch,
    categoryId,
    setCategoryId,
    page,
    setPage,
    totalPages,
    totalElements,
  };
}