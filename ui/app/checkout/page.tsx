"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { ArrowLeft, CheckCircle2, LockKeyhole, ShieldCheck } from "lucide-react";
import { isLocalDevelopmentHost } from "@/lib/auth/localDevelopment";

type RequestState =
  | { kind: "submitted"; message: string }
  | { kind: "local"; message: string };

export default function CheckoutPage() {
  const [nodes, setNodes] = useState(1);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [requestState, setRequestState] = useState<RequestState | null>(null);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      const requestedNodes = Number(new URLSearchParams(window.location.search).get("nodes"));
      if (Number.isInteger(requestedNodes) && requestedNodes >= 1 && requestedNodes <= 50) {
        setNodes(requestedNodes);
      }
    }, 0);
    return () => window.clearTimeout(timer);
  }, []);

  async function submitRequest() {
    setBusy(true);
    setError("");
    try {
      const response = await fetch("/api/shield-pro-requests", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "same-origin",
        body: JSON.stringify({ nodes }),
      });
      const result = await response.json() as { error?: string; request?: { id: string } };
      if (response.ok && result.request?.id) {
        setRequestState({
          kind: "submitted",
          message: "Your Shield™ Pro request was recorded for review. No payment has been taken and access is not activated automatically.",
        });
        return;
      }

      if (response.status === 401 && isLocalDevelopmentHost(window.location.host)) {
        const request = {
          nodes,
          monthly_price_usd: 299 + nodes * 29,
          created_at: new Date().toISOString(),
        };
        window.localStorage.setItem("faultplane:shield-pro-request-preview", JSON.stringify(request));
        setRequestState({
          kind: "local",
          message: "Local preview only: request details were saved in this browser and were not submitted for review.",
        });
        return;
      }

      throw new Error(result.error || "Could not submit the Shield™ Pro request.");
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Could not submit the Shield™ Pro request.");
    } finally {
      setBusy(false);
    }
  }

  const monthlyPrice = 299 + nodes * 29;

  return (
    <main className="fp-checkout-page">
      <div className="fp-checkout-card">
        <Link href="/pro" className="fp-checkout-back"><ArrowLeft size={14} /> Back to Shield™ Pro</Link>
        <div className="fp-checkout-mark"><LockKeyhole size={20} /></div>
        <div className="fp-pro-kicker">FAULTPLANE SHIELD™ PRO · REQUEST</div>
        {requestState ? (
          <div className="fp-checkout-success" role="status">
            <CheckCircle2 size={30} />
            <h1>{requestState.kind === "submitted" ? "Request recorded" : "Local preview saved"}</h1>
            <p>{requestState.message}</p>
            <Link href="/dashboard" className="fp-plan-cta">Return to dashboard</Link>
          </div>
        ) : (
          <>
            <h1>Review Shield™ Pro request</h1>
            <p className="fp-checkout-lead">
              Selected configuration: <strong>{nodes} GPU {nodes === 1 ? "node" : "nodes"}</strong>
            </p>
            <div className="fp-checkout-summary">
              <div><span>Plan</span><b>FaultPlane Shield™ Pro</b></div>
              <div><span>Price estimate</span><b>${monthlyPrice.toLocaleString("en-US")}/mo</b></div>
              <div><span>Pricing</span><b>$299/mo base + $29/node</b></div>
              <div><span>Included</span><b>Kernel Guard · Spend Caps · Multi-Node Failover · Priority Support</b></div>
            </div>
            <button className="fp-pay-button stripe" disabled={busy} onClick={() => void submitRequest()}>
              {busy ? "Submitting request…" : "Submit Shield™ Pro request"}
            </button>
            {error && <p className="fp-control-error" role="alert">{error}</p>}
            <div className="fp-payment-pending">
              <ShieldCheck size={18} />
              <div>
                <b>Request only · no payment</b>
                <p>Submitting records your selected node count for review. It does not charge you or activate a licence.</p>
              </div>
            </div>
          </>
        )}
        <div className="fp-checkout-security">
          <ShieldCheck size={15} />
          <span>Paid access requires a configured payment provider and verified server-side entitlement.</span>
        </div>
      </div>
    </main>
  );
}
