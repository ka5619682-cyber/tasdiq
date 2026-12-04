import Link from "next/link";
import { AuthForm } from "../AuthForm";
import { login } from "../actions";

export default async function LoginPage({ searchParams }: { searchParams: Promise<{ next?: string }> }) {
  const { next } = await searchParams;
  return (
    <>
      <h1 className="mb-4 text-xl font-bold">دخول</h1>
      <AuthForm
        action={login}
        submit="دخول"
        hidden={{ next: next ?? "" }}
        fields={[
          { name: "email", label: "البريد الإلكتروني", type: "email", autoComplete: "email", dir: "ltr" },
          { name: "password", label: "كلمة السر", type: "password", autoComplete: "current-password", dir: "ltr" },
        ]}
      />
      <p className="mt-4 text-center text-sm text-slate-600">ما عندكش حساب؟ <Link href="/signup" className="font-semibold text-brand-700">سجّل</Link></p>
    </>
  );
}
