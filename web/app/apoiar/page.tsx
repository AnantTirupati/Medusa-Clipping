import { redirect } from "next/navigation";

// Support for Medusa Clip is exclusively via GitHub Sponsors. Keep the /apoiar
// route (legacy links + medusaclip.com/apoiar) redirecting there.
const SPONSORS_URL = "https://github.com/sponsors/Edualnog";

export default function ApoiarPage() {
  redirect(SPONSORS_URL);
}
