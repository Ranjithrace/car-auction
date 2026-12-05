const eur = new Intl.NumberFormat("en-IE", { style: "currency", currency: "EUR" });

export const money = (amount: string | null) => amount === null ? "—" : eur.format(Number(amount));
export const date = (value: string | null) => value ? new Date(value).toLocaleString() : "—";
export const label = (status: string) => status === "completed" ? "Ended" : status.charAt(0).toUpperCase() + status.slice(1);
