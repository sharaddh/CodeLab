import { redirect } from "next/navigation";

// This local workspace has no account service.
export default function LoginPage() {
  redirect("/");
}
