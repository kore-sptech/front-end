import Form from "../../ui/molecules/Form";
import {
  buildProductTrail,
  productStockRoute,
} from "../../features/products/productTrail";
import { useLocation, useNavigate, useParams } from "react-router-dom";

import Breadcrumbs from "../../ui/molecules/Breadcrumbs";
import Button from "../../ui/atoms/Button";
import Control from "../../ui/atoms/Control";
import Field from "../../ui/atoms/Field";
import MoneyInput from "../../ui/atoms/MoneyInput";
import Panel from "../../ui/molecules/Panel";
import { formatCurrency } from "../../utils/formatters";
import { useProductName } from "../../features/products/useProductName";
import { useStockEntry } from "../../features/inventory/useStockEntry";

/**
 * Page: entrada de estoque (novo lote) para um produto.
 *
 * @returns {React.ReactElement}
 */
export default function StockEntryPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const location = useLocation();

  const productName = useProductName(id, {
    initialName: location.state?.nome ?? "",
  });

  const { values, change, errors, isSaving, submit } = useStockEntry({
    productId: id,
    onSaved: () => navigate(productStockRoute(id)),
  });

  const onSubmit = async (event) => {
    event.preventDefault();
    await submit();
  };

  return (
    <main className="kore-page h-full w-full overflow-y-auto bg-[#000C24] text-[#DAE2FF]">
      <div className="kore-form-header flex flex-col gap-2">
        <h1 className="text-4xl font-bold">ADICIONAR ESTOQUE</h1>
        <span className="block h-1 w-12 rounded-3xl bg-[#48DCFC]" />

        <Breadcrumbs
          items={buildProductTrail({
            level: "stockEntry",
            productId: id,
            productName,
          })}
        />
      </div>

      <div className="flex justify-center">
        <Form onSubmit={onSubmit} className="kore-stock-entry-form">
          <Panel
            className="max-w-2xl grow text-[#BBC9CD]"
            bodyClassName="flex flex-col"
          >
            <Field label="Quantidade" error={errors.quantity}>
              <Control
                type="number"
                min="1"
                step="1"
                placeholder="0"
                value={values.quantity}
                invalid={Boolean(errors.quantity)}
                onChange={(event) => change("quantity", event.target.value)}
              />
            </Field>

            <Field
              className="mt-4"
              label="Data de validade"
              error={errors.expiryDate}
            >
              <Control
                type="date"
                value={values.expiryDate}
                onChange={(event) => change("expiryDate", event.target.value)}
              />
            </Field>

            <Field
              className="mt-4"
              label="Valor (R$)"
              hint={values.unitPrice && formatCurrency(values.unitPrice)}
              error={errors.unitPrice}
            >
              <MoneyInput
                value={values.unitPrice ? formatCurrency(values.unitPrice) : ""}
                invalid={Boolean(errors.unitPrice)}
                onChange={(event) => {
                  const digits = event.target.value.replace(/\D/g, "");
                  change(
                    "unitPrice",
                    digits ? (Number(digits) / 100).toFixed(2) : "",
                  );
                }}
              />
            </Field>

            <label className="mt-4 flex cursor-pointer items-center gap-3">
              <input
                type="checkbox"
                className="toggle toggle-primary"
                checked={Boolean(values.novoItem)}
                onChange={(event) => change("novoItem", event.target.checked)}
              />
              <span className="text-sm">
                Novo item comprado (gera despesa no financeiro)
              </span>
            </label>

            <div className="mt-8 flex flex-col justify-between gap-12 md:flex-row">
              <Button
                type="submit"
                size="lg"
                loading={isSaving}
                loadingLabel="Registrando..."
              >
                Alterar
              </Button>

              <Button
                type="button"
                variant="neutral"
                size="lg"
                onClick={() => navigate(productStockRoute(id))}
              >
                Cancelar
              </Button>
            </div>
          </Panel>
        </Form>
      </div>
    </main>
  );
}
