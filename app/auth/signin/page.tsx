import { Suspense } from "react";
import SigninForm from "./form";

export default function SigninPage() {
  return (
    <Suspense fallback={null}>
      <SigninForm />
    </Suspense>
  );
}
