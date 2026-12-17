import { SignIn, SignUp } from "@clerk/react";
import { ArrowUpRight } from "lucide-react";
import { Link } from "wouter";
import valley from "./landing/valley.webp";
import { PublicHeader } from "./PublicHeader";
import "./auth.css";

const basePath = import.meta.env.BASE_URL.replace(/\/$/, "");

export function AuthPage({ register = false }: { register?: boolean }) {
  return (
    <div className="flex min-h-dvh flex-col">
      <PublicHeader>
        <Link href="/demo" className="inline-flex items-center gap-1 text-primary">
          Explore the demo <ArrowUpRight size={16} />
        </Link>
      </PublicHeader>
      <main className="grid flex-1 place-items-center px-4 py-6 sm:px-8 sm:py-12">
        <div className="auth-panel">
          <div className="auth-art">
            <img src={valley} alt="" />
          </div>
          <div className="auth-form">
            {register
              ? <SignUp routing="path" path={basePath + "/sign-up"} signInUrl={basePath + "/sign-in"} />
              : <SignIn routing="path" path={basePath + "/sign-in"} signUpUrl={basePath + "/sign-up"} />}
          </div>
        </div>
      </main>
    </div>
  );
}
