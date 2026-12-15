import { redirect } from "next/navigation";

/** La raíz lleva al panel; si no hay sesión, el proxy manda al login. */
export default function Home() {
  redirect("/dashboard");
}
