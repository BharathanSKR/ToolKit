// /business is another name for a business owner's area (My tools). Admins and vendors get
// forwarded from there to their own area.
import { redirect } from "next/navigation";

export default function BusinessPage() {
  redirect("/account");
}
