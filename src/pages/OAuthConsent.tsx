import { useCallback, useEffect, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { toast } from "sonner";
import { Check } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { AuthDialog } from "@/components/AuthDialog";
import { Button } from "@/components/ui/button";
import { oauthReturnPath } from "@/lib/oauth-return-path";
import logo from "@/assets/logo.svg";

type ConsentDetails = {
  client?: { name?: string | null } | null;
  redirect_url?: string | null;
  redirect_to?: string | null;
  redirect_uri?: string | null;
};
type ConsentResponse = { data: ConsentDetails | null; error: { message: string } | null };

// The sign-in client's consent helpers are newer than its bundled types.
const oauth = (supabase.auth as unknown as {
  oauth: {
    getAuthorizationDetails(id: string): Promise<ConsentResponse>;
    approveAuthorization(id: string): Promise<ConsentResponse>;
    denyAuthorization(id: string): Promise<ConsentResponse>;
  };
}).oauth;

type Status = "loading" | "signed-out" | "ready" | "redirecting" | "error";

const CAPABILITIES = ["See your to-do and shopping lists", "Check items off", "Add new items"];

const hostOf = (url?: string | null) => {
  try {
    return url ? new URL(url).host : null;
  } catch {
    return null;
  }
};

export default function OAuthConsent() {
  const [params] = useSearchParams();
  const authorizationId = params.get("authorization_id") ?? "";
  const [status, setStatus] = useState<Status>("loading");
  const [details, setDetails] = useState<ConsentDetails | null>(null);
  const [email, setEmail] = useState<string | null>(null);
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState<"approve" | "deny" | null>(null);
  const [authOpen, setAuthOpen] = useState(false);

  const returnTo = oauthReturnPath(window.location.pathname + window.location.search);

  const load = useCallback(async () => {
    if (!authorizationId) {
      setMessage("This connection link is incomplete. Go back to the app you were connecting and start again.");
      setStatus("error");
      return;
    }
    const { data: sess } = await supabase.auth.getSession();
    if (!sess.session) {
      setEmail(null);
      setStatus("signed-out");
      setAuthOpen(true);
      return;
    }
    setEmail(sess.session.user.email ?? null);
    setAuthOpen(false);
    setStatus("loading");
    try {
      const { data, error } = await oauth.getAuthorizationDetails(authorizationId);
      if (error || !data) {
        setMessage("This connection request has expired or isn't valid any more. Go back to the app you were connecting and start again.");
        setStatus("error");
        return;
      }
      const immediate = data.redirect_url ?? data.redirect_to;
      if (immediate && !data.client) {
        setStatus("redirecting");
        window.location.href = immediate;
        return;
      }
      setDetails(data);
      setStatus("ready");
    } catch {
      setMessage("We couldn't load this connection request. Check your connection and try again.");
      setStatus("error");
    }
  }, [authorizationId]);

  useEffect(() => {
    load();
    const { data: { subscription } } = supabase.auth.onAuthStateChange((event) => {
      if (event === "SIGNED_IN" || event === "SIGNED_OUT") setTimeout(load, 0);
    });
    return () => subscription.unsubscribe();
  }, [load]);

  const handleSignIn = async (emailInput: string, password: string) => {
    const { error } = await supabase.auth.signInWithPassword({ email: emailInput, password });
    if (error) {
      toast.error(error.message || "Sign in failed");
      throw error;
    }
  };

  const handleSignUp = async (emailInput: string, password: string, name: string) => {
    const { data, error } = await supabase.auth.signUp({
      email: emailInput,
      password,
      options: { data: { name }, emailRedirectTo: new URL(returnTo, window.location.origin).href },
    });
    if (error) {
      toast.error(error.message || "Sign up failed");
      throw error;
    }
    if (!data.session) toast.success("Check your email to confirm your account, then you'll come right back here.");
  };

  const decide = async (approve: boolean) => {
    setBusy(approve ? "approve" : "deny");
    try {
      const { data, error } = approve
        ? await oauth.approveAuthorization(authorizationId)
        : await oauth.denyAuthorization(authorizationId);
      const target = data?.redirect_url ?? data?.redirect_to;
      if (error || !target) {
        toast.error(approve ? "We couldn't approve the connection. Please try again." : "We couldn't cancel the connection. Please try again.");
        setBusy(null);
        return;
      }
      setStatus("redirecting");
      window.location.href = target;
    } catch {
      toast.error("Something went wrong. Please try again.");
      setBusy(null);
    }
  };

  const clientName = details?.client?.name?.trim() || "This app";
  const clientHost = hostOf(details?.redirect_uri);

  return (
    <main className="min-h-[100dvh] bg-background flex items-center justify-center p-4">
      <AuthDialog open={authOpen} onOpenChange={setAuthOpen} onSignIn={handleSignIn} onSignUp={handleSignUp} returnTo={returnTo} />
      <section className="w-full max-w-md rounded-3xl border border-border bg-card text-card-foreground p-6 sm:p-8 shadow-lg space-y-6">
        <img src={logo} alt="honeydew, please." className="w-12 h-auto" />

        {(status === "loading" || status === "redirecting") && (
          <p className="text-muted-foreground" role="status">
            {status === "loading" ? "Loading…" : "Taking you back…"}
          </p>
        )}

        {status === "error" && (
          <div className="space-y-2" role="alert">
            <h1 className="text-2xl font-semibold text-foreground">This link didn't work</h1>
            <p className="text-muted-foreground">{message}</p>
          </div>
        )}

        {status === "signed-out" && (
          <div className="space-y-4">
            <h1 className="text-2xl font-semibold text-foreground">Sign in to connect 🍈</h1>
            <p className="text-muted-foreground">Sign in to your honeydew account to continue connecting.</p>
            <Button className="w-full" onClick={() => setAuthOpen(true)}>Sign in</Button>
          </div>
        )}

        {status === "ready" && (
          <>
            <div className="space-y-2">
              <h1 className="text-2xl font-semibold text-foreground">Connect {clientName} to honeydew, please.</h1>
              <p className="text-muted-foreground">
                {clientName} will be able to use honeydew as you{clientHost ? ` (${clientHost})` : ""}.
              </p>
            </div>

            <ul className="space-y-3">
              {CAPABILITIES.map((item) => (
                <li key={item} className="flex items-center gap-3 text-foreground">
                  <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-primary/15 text-primary">
                    <Check className="h-4 w-4" aria-hidden />
                  </span>
                  {item}
                </li>
              ))}
            </ul>

            <p className="text-sm text-muted-foreground">
              It only reaches the households you already belong to, and never more than you can do in the app yourself.
            </p>

            <div className="rounded-2xl bg-muted px-4 py-3 text-sm">
              <span className="text-muted-foreground">Signed in as </span>
              <span className="font-medium text-foreground break-all">{email ?? "your account"}</span>
              <button
                type="button"
                className="block min-h-0 text-primary underline underline-offset-2 mt-1"
                onClick={() => supabase.auth.signOut()}
              >
                Use a different account
              </button>
            </div>

            <div className="space-y-3">
              <Button className="w-full" disabled={busy !== null} onClick={() => decide(true)}>
                {busy === "approve" ? "Approving…" : "Approve"}
              </Button>
              <Button variant="outline" className="w-full" disabled={busy !== null} onClick={() => decide(false)}>
                {busy === "deny" ? "Cancelling…" : "Cancel connection"}
              </Button>
            </div>
          </>
        )}
      </section>
    </main>
  );
}
