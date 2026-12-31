import { fireEvent, screen, waitFor } from "@testing-library/react";
import { beforeEach, vi } from "vitest";
import { renderWithProviders } from "@/test/render";
import { CatalogManager } from "./catalog-manager";

const { packagesList, packagesUpdate, patientsList, productsList, productsUpdate, sellInjectable } = vi.hoisted(() => ({
  packagesList: vi.fn(),
  packagesUpdate: vi.fn(),
  patientsList: vi.fn(),
  productsList: vi.fn(),
  productsUpdate: vi.fn(),
  sellInjectable: vi.fn(),
}));

vi.mock("@/services/api", () => ({
  DefaultService: {
    packagesCreate: vi.fn(),
    packagesDelete: vi.fn(),
    packagesList,
    packagesUpdate,
    patientsList,
    productsCreate: vi.fn(),
    productsDelete: vi.fn(),
    productsList,
    productsUpdate,
  },
}));

vi.mock("@/generated", () => ({
  PatientApplicationsService: { patientApplicationsSellInjectable: sellInjectable },
}));

const product = { id: "p1", name: "Vitamina D", price: 90, applicationCount: 1, isActive: true };
const packageItem = { productId: "p1", productName: "Vitamina D", applicationCount: 1 };
const catalogPackage = { id: "k1", name: "Plano Vitamina", price: 320, isActive: true, items: [packageItem] };

function mockCatalog() {
  productsList.mockResolvedValue({ items: [product], page: 1, pageSize: 100, total: 1 });
  packagesList.mockResolvedValue({ items: [catalogPackage], page: 1, pageSize: 100, total: 1 });
}

describe("CatalogManager", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockCatalog();
  });

  it("shows products and packages returned by the catalog API", async () => {
    renderWithProviders(<CatalogManager />);

    expect(await screen.findByText("Vitamina D")).toBeVisible();
    expect(await screen.findByText("Plano Vitamina")).toBeVisible();
    expect(screen.queryByRole("button", { name: "Vender injetável" })).not.toBeInTheDocument();
  });

  it("creates an injectable sale and keeps the operation id when retrying", async () => {
    productsList.mockResolvedValue({ items: [product, { ...product, id: "p2", name: "Produto inativo", isActive: false }], total: 2 });
    patientsList.mockResolvedValue({ items: [{ id: "pt1", name: "Ana Silva" }], total: 1 });
    sellInjectable.mockRejectedValueOnce(new Error("Falha de conexão")).mockResolvedValueOnce({});

    renderWithProviders(<CatalogManager canSellInjectable />);
    fireEvent.click(screen.getByRole("button", { name: "Vender injetável" }));
    expect(screen.getByRole("button", { name: "Confirmar venda" })).toBeDisabled();
    fireEvent.change(screen.getByRole("combobox", { name: "Paciente" }), { target: { value: "Ana" } });
    fireEvent.click(await screen.findByRole("button", { name: /Ana Silva/ }, { timeout: 5000 }));
    await screen.findByRole("option", { name: "Vitamina D" });
    expect(screen.queryByRole("option", { name: "Produto inativo" })).not.toBeInTheDocument();
    fireEvent.change(screen.getByLabelText("Injetável"), { target: { value: "p1" } });
    fireEvent.change(screen.getByLabelText("Vencimento da cobrança"), { target: { value: "2027-01-15" } });
    fireEvent.change(screen.getByLabelText(/Quantidade/), { target: { value: "0" } });
    expect(screen.getByRole("button", { name: "Confirmar venda" })).toBeDisabled();
    fireEvent.change(screen.getByLabelText(/Quantidade/), { target: { value: "3" } });
    expect(screen.getByText(/270,00/)).toBeVisible();

    fireEvent.click(screen.getByRole("button", { name: "Confirmar venda" }));
    expect(await screen.findByRole("alert")).toBeVisible();
    expect(screen.getByText(/confira Contas a receber/)).toBeVisible();
    expect(sellInjectable).toHaveBeenNthCalledWith(1, "pt1", {
      productId: "p1", dueDate: "2027-01-15", saleId: expect.stringMatching(/^[0-9a-f-]{36}$/), expectedPrice: 90, expectedApplicationCount: 1, quantity: 3,
    });
    fireEvent.click(screen.getByRole("button", { name: "Confirmar venda" }));
    expect(await screen.findByText(/Venda registrada/)).toBeVisible();
    expect(sellInjectable.mock.calls[1]).toEqual(sellInjectable.mock.calls[0]);
  }, 15000);

  it("updates products and packages through the authenticated API client", async () => {
    productsUpdate.mockResolvedValue({ ...product, name: "Vitamina D Plus" });
    packagesUpdate.mockResolvedValue({ ...catalogPackage, name: "Plano Premium" });

    renderWithProviders(<CatalogManager />);
    await screen.findByText("Vitamina D");

    fireEvent.click(screen.getAllByRole("button", { name: "Editar" })[0]);
    fireEvent.change(screen.getByLabelText("Nome"), { target: { value: "Vitamina D Plus" } });
    fireEvent.click(screen.getByRole("button", { name: "Salvar" }));

    await waitFor(() => expect(productsUpdate).toHaveBeenCalledWith("p1", {
      applicationCount: 1,
      isActive: true,
      name: "Vitamina D Plus",
      price: 90,
    }));

    fireEvent.click(screen.getAllByRole("button", { name: "Editar" })[1]);
    fireEvent.change(screen.getByLabelText("Nome"), { target: { value: "Plano Premium" } });
    fireEvent.click(screen.getByRole("button", { name: "Salvar" }));

    await waitFor(() => expect(packagesUpdate).toHaveBeenCalledWith("k1", {
      isActive: true,
      items: [{ applicationCount: 1, productId: "p1" }],
      name: "Plano Premium",
      price: 320,
    }));
  });

  it("shows the backend detail when an update fails", async () => {
    productsUpdate.mockRejectedValue({ body: { detail: "Produto duplicado nesta clinica." } });

    renderWithProviders(<CatalogManager />);
    await screen.findByText("Vitamina D");

    fireEvent.click(screen.getAllByRole("button", { name: "Editar" })[0]);
    fireEvent.click(screen.getByRole("button", { name: "Salvar" }));

    expect(await screen.findByText("Produto duplicado nesta clinica.")).toBeVisible();
  });

  it("shows the backend detail when a package update fails", async () => {
    packagesUpdate.mockRejectedValue({ body: { detail: "Produto inativo no pacote." } });

    renderWithProviders(<CatalogManager />);
    await screen.findByText("Plano Vitamina");

    fireEvent.click(screen.getAllByRole("button", { name: "Editar" })[1]);
    fireEvent.click(screen.getByRole("button", { name: "Salvar" }));

    expect(await screen.findByText("Produto inativo no pacote.")).toBeVisible();
  });
});
