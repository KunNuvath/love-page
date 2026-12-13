import React from "react";
import Link from "next/link";
import Navbar from "@/src/components/Navbar";
import { ArrowLeft, RotateCcw } from "lucide-react";

export const metadata = {
  title: "Refund Policy | LovePage",
  description: "14-Day Refund Policy for LovePage (lovepage.site).",
};

export default function RefundPolicyPage() {
  return (
    <div className="min-h-screen bg-[#fbf4ec] text-[#2d221e]">
      <Navbar />

      <main className="max-w-3xl mx-auto px-4 sm:px-6 pt-8 sm:pt-10 pb-20">
        <Link
          href="/"
          className="inline-flex items-center gap-1.5 text-xs font-bold text-[#cf493e] hover:underline mb-6"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          <span>Back to LovePage</span>
        </Link>

        <div className="bg-white rounded-3xl border border-[#e2d2c1] shadow-sm p-6 sm:p-10 space-y-6">
          <div className="border-b border-[#efe2d3] pb-5">
            <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#cf493e]/10 text-[#cf493e] text-xs font-bold uppercase tracking-wider mb-3">
              <RotateCcw className="h-3.5 w-3.5" />
              <span>14-Day Money-Back Guarantee</span>
            </div>
            <h1 className="text-3xl sm:text-4xl font-extrabold text-[#2d221e]">
              Refund Policy
            </h1>
            <p className="text-xs text-[#7e6d60] mt-1.5">
              Effective Date: November 22, 2026 • LovePage (https://lovepage.site)
            </p>
          </div>

          <section className="space-y-3 text-sm text-[#4a3f38] leading-relaxed">
            <h2 className="text-lg font-bold text-[#2d221e]">1. 14-Day Full Refund Right</h2>
            <p>
              At <strong>LovePage</strong> (<a href="https://www.lovepage.site" className="text-[#cf493e] underline">https://www.lovepage.site</a>), we want you to be delighted with your digital keepsake or 3D flipbook. If you purchase any Premium template unlock on LovePage ($4.99 to $9.99 USD), you have the right to cancel your order and request a <strong>full refund within 14 days</strong> of the transaction date, without giving any reason and without any exceptions.
            </p>
          </section>

          <section className="space-y-3 text-sm text-[#4a3f38] leading-relaxed">
            <h2 className="text-lg font-bold text-[#2d221e]">2. How to Request a Refund</h2>
            <p>
              Payments on LovePage are processed securely through <strong>ABA PayWay (ABA Bank)</strong>. To request a refund within 14 days of purchase:
            </p>
            <ul className="list-disc pl-5 space-y-1.5">
              <li>
                Email us directly at{" "}
                <a href="mailto:support@lovepage.site" className="text-[#cf493e] font-semibold underline">
                  support@lovepage.site
                </a>{" "}
                with the email address used at checkout and your ABA PayWay transaction ID / receipt.
              </li>
              <li>
                Or reach out via our{" "}
                <Link href="/#contact" className="text-[#cf493e] font-semibold underline">
                  Contact form
                </Link>{" "}
                and we will process your refund promptly.
              </li>
            </ul>
          </section>

          <section className="space-y-3 text-sm text-[#4a3f38] leading-relaxed">
            <h2 className="text-lg font-bold text-[#2d221e]">3. Processing Time</h2>
            <p>
              Once approved, refunds are issued back to your original payment method (ABA KHQR, ABA Bank account, Visa, Mastercard, JCB, or UnionPay) and typically appear within 3 to 7 business days depending on your bank.
            </p>
          </section>

          <div className="pt-6 border-t border-[#efe2d3] flex flex-wrap items-center gap-5 text-xs font-semibold text-[#cf493e]">
            <Link href="/terms" className="hover:underline">
              Terms of Service
            </Link>
            <Link href="/privacy" className="hover:underline">
              Privacy Policy
            </Link>
            <Link href="/templates" className="hover:underline">
              Templates &amp; Pricing
            </Link>
          </div>
        </div>
      </main>
    </div>
  );
}
