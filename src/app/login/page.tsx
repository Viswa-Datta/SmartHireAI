import type { Metadata } from "next";
import { Suspense } from "react";
import { Logo } from "@/components/logo";
import { LoginForm } from "./login-form";

export const metadata: Metadata = { title: "Sign in" };

export default function LoginPage() {
  return (
    <div className="flex-1 grid lg:grid-cols-[1fr_minmax(0,34rem)]">
      <div className="hidden lg:flex flex-col justify-between bg-ink text-white p-12">
        <Logo inverted />
        <blockquote className="max-w-md">
          <p className="font-serif text-2xl leading-snug">
            “Tell me about a time you had to debug something under pressure.”
          </p>
          <p className="mt-4 text-white/65 text-[0.9375rem]">
            Practice the question out loud, hear a follow-up, and see exactly which parts of your answer landed.
          </p>
        </blockquote>
        <p className="text-sm text-white/50">Your camera is only used for presence checks and is never recorded.</p>
      </div>

      <div className="flex flex-col justify-center px-6 py-12 sm:px-12">
        <div className="w-full max-w-sm mx-auto">
          <Logo className="lg:hidden mb-10" />
          <Suspense>
            <LoginForm />
          </Suspense>
        </div>
      </div>
    </div>
  );
}
