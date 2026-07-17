export const demoInvoices = [
  {
    id: "INV-1042",
    vendor: "Northstar Office",
    amount: 840,
    currency: "EUR",
    dueDate: "2026-07-28",
    category: "Office supplies",
    status: "new"
  },
  {
    id: "INV-1043",
    vendor: "Atlas Freight",
    amount: 1840,
    currency: "EUR",
    dueDate: "2026-07-24",
    category: "Logistics",
    status: "new"
  },
  {
    id: "INV-1044",
    vendor: "Cedar Cloud",
    amount: 249,
    currency: "EUR",
    dueDate: "2026-08-02",
    category: "Software",
    status: "new"
  }
];

export function getDemoInvoice(id) {
  return demoInvoices.find((invoice) => invoice.id === id);
}
