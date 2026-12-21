import { useState, type FormEvent } from "react";
import { CheckCircle2, Clock3, Crown, Smartphone } from "lucide-react";
import { supabase } from "./lib/supabase";
import "./export-paywall.css";

export default function ExportPaywall() {
  const [senderName, setSenderName] = useState("");
  const [busy, setBusy] = useState(false);
  const [sent, setSent] = useState(false);
  const [error, setError] = useState("");

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    setBusy(true);
    setError("");
    try {
      const { data, error: invokeError } = await supabase.functions.invoke("mediapark-admin", {
        body: { action: "submit-payment", sender_name: senderName.trim() },
      });
      if (invokeError) throw invokeError;
      if (data?.error) throw new Error(data.error);
      setSent(true);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Your request could not be sent. Please try again.");
    } finally {
      setBusy(false);
    }
  };

  if (sent) return <div className="mp-paywall">
    <span className="mp-paywall-icon"><Clock3 size={23}/></span>
    <h3>Payment details submitted</h3>
    <p>Your sender name has been sent to the MediaPark administrator. Pro access will be enabled after your payment is reviewed.</p>
    <span className="mp-paywall-pending">Awaiting admin review</span>
  </div>;

  return <div className="mp-paywall">
    <span className="mp-paywall-icon"><Crown size={23}/></span>
    <div className="mp-paywall-kicker">MEDIAPARK PRO</div>
    <h3>Your two free exports have been used</h3>
    <p>To continue exporting, make your payment using the number below. Then enter the sender's name exactly as it appears on the payment.</p>
    <div className="mp-pay-number"><Smartphone size={18}/><strong>0796717167</strong></div>
    <form onSubmit={submit}>
      <label htmlFor="mp-payment-sender">Payment sender's name</label>
      <input id="mp-payment-sender" value={senderName} onChange={e=>setSenderName(e.target.value)} placeholder="Enter sender's full name" minLength={2} maxLength={80} required />
      {error && <p className="mp-pay-error" role="alert">{error}</p>}
      <button type="submit" disabled={busy || senderName.trim().length<2}>{busy?"Submitting…":"I have paid · Submit for review"}</button>
    </form>
    <small><CheckCircle2 size={13}/> Your request is not approved automatically. The administrator will review it.</small>
  </div>;
}
