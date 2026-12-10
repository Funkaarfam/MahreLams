// Edit these to change the store details.
export const CONFIG = {
  BRAND: "MEHRE LAMS",
  WHATSAPP_NUMBER: "923254278784", // international format, no +, spaces or hyphens
  INSTAGRAM_URL: "https://instagram.com/mehrelams",
  EMAIL: "mehrelamz911@gmail.com",
  PHONE: "0325 4278784",
  CURRENCY: "PKR",
}
export const pkr = (n: number) => `${CONFIG.CURRENCY} ${n.toLocaleString("en-US")}`
