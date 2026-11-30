export function price(mode: string | undefined, amount: unknown, currency: string | null | undefined) {
  if (mode == "ON_REQUEST" || amount == null || amount === "") {
    return "Price on request";
  }
  const value = Number(amount);
  if (Number.isNaN(value)) {
    return "Price on request";
  }
  return `${currency ?? "LKR"} ${value.toLocaleString("en-US", { maximumFractionDigits: 0 })}`;
}

export function date(value: string | null | undefined) {
  if (!value) return "";
  return new Date(value).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" });
}

export function label(value: string) {
  return value
    .toLowerCase()
    .split("_")
    .map((word) => word.charAt(0).toUpperCase() + word.slice(1))
    .join(" ");
}

// Images may be absolute URLs, site paths, or backend storage keys.
export function imageUrl(value: string | null | undefined, folder?: string) {
  if (!value) return null;
  if (value.startsWith("http") || value.startsWith("/")) return value;
  if (folder) return `/api/${folder}/${value.split("/").pop()}`;
  return null;
}
