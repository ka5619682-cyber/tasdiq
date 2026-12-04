import { takeNextOrder } from "../orders/actions";

export const dynamic = "force-dynamic";

export default async function NextOrder() {
  await takeNextOrder();
  return null;
}
