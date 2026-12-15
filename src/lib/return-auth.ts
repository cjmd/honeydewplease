import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { oauthReturnPath } from "@/lib/oauth-return-path";

/**
 * Sign-in handlers for pages that keep the person where they are (consent, quick add)
 * instead of sending them to /app. The page reacts to the new session itself.
 */
export function stayHereAuth(returnTo: string) {
  const safe = oauthReturnPath(returnTo);
  return {
    onSignIn: async (email: string, password: string) => {
      const { error } = await supabase.auth.signInWithPassword({ email, password });
      if (error) {
        toast.error(error.message || "Sign in failed");
        throw error;
      }
    },
    onSignUp: async (email: string, password: string, name: string) => {
      const { data, error } = await supabase.auth.signUp({
        email,
        password,
        options: { data: { name }, emailRedirectTo: new URL(safe, window.location.origin).href },
      });
      if (error) {
        toast.error(error.message || "Sign up failed");
        throw error;
      }
      if (!data.session) toast.success("Check your email to confirm your account, then you'll come right back here.");
    },
  };
}
