import Link from "next/link";
import { AuthForm } from "../AuthForm";
import { signup } from "../actions";

export default function SignupPage() {
  return (
    <>
      <h1 className="mb-4 text-xl font-bold">أنشئ حسابك</h1>
      <AuthForm
        action={signup}
        submit="إنشاء الحساب"
        fields={[
          { name: "name", label: "اسمك", autoComplete: "name" },
          { name: "shop", label: "اسم المتجر" },
          { name: "phone", label: "رقم الهاتف", type: "tel", autoComplete: "tel", dir: "ltr" },
          { name: "email", label: "البريد الإلكتروني", type: "email", autoComplete: "email", dir: "ltr" },
          { name: "password", label: "كلمة السر (8 حروف على الأقل)", type: "password", autoComplete: "new-password", dir: "ltr" },
        ]}
      />
      <p className="mt-4 text-center text-sm text-slate-600">عندك حساب؟ <Link href="/login" className="font-semibold text-brand-700">دخول</Link></p>
    </>
  );
}
